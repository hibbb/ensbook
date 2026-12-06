import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import process from "node:process";
import console from "node:console";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const [kind, ...options] = process.argv.slice(2);
const dryRun = options.includes("--dry-run");
let releaseTag;
let mainPublished = false;

function git(...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

function run(command, ...args) {
  console.log(
    `> ${command} ${args.map((arg) => JSON.stringify(arg)).join(" ")}`,
  );
  if (!dryRun) execFileSync(command, args, { cwd: root, stdio: "inherit" });
}

function version() {
  return JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  ).version;
}

try {
  if (
    !["patch", "minor", "major"].includes(kind) ||
    options.some((arg) => arg !== "--dry-run")
  ) {
    throw new Error(
      "用法：pnpm release:patch / release:minor / release:major，可追加 --dry-run。",
    );
  }
  const branch = git("branch", "--show-current");
  if (!["main", "dev"].includes(branch))
    throw new Error("请在 main 或 dev 分支运行发布命令。");
  const changes = git(
    "status",
    "--porcelain",
    "--untracked-files=normal",
    "--",
    ".",
    ":(exclude,glob)**/local*",
  );
  if (changes && !dryRun) throw new Error("请先提交项目改动，再运行发布命令。");
  git("remote", "get-url", "hibbb");
  git("cliff", "--version");
  if (dryRun)
    console.log("仅预览。版本号按本地文件计算，正式发布时以同步后的版本为准。");

  run("git", "fetch", "hibbb", "--tags");
  // A failed push must be retried for the existing release, without bumping again.
  const pending = git("log", "hibbb/main..main", "--format=%s");
  if (/^chore\(release\): v/m.test(pending)) {
    throw new Error(
      "main 中有尚未推送的发布提交。请先检查 git log hibbb/main..main，并完成该次发布。",
    );
  }
  run("git", "switch", "dev");
  run("git", "merge", "--ff-only", "hibbb/dev");
  run("git", "switch", "main");
  run("git", "merge", "--ff-only", "hibbb/main");
  run("git", "merge", "--no-edit", "dev");
  run("pnpm", "install", "--frozen-lockfile");

  const current = version();
  if (!/^\d+\.\d+\.\d+$/.test(current))
    throw new Error("此脚本支持正式版本号，请先检查 package.json 的 version。");
  const parts = current.split(".").map(Number);
  const index = { major: 0, minor: 1, patch: 2 }[kind];
  parts[index] += 1;
  for (let i = index + 1; i < parts.length; i++) parts[i] = 0;
  releaseTag = `v${parts.join(".")}`;
  if (git("tag", "--list", releaseTag))
    throw new Error(`标签 ${releaseTag} 已存在，请检查前一次发布。`);
  run("pnpm", "version", kind, "--no-git-tag-version");
  if (!dryRun && `v${version()}` !== releaseTag)
    throw new Error("实际版本号与预期不一致，发布已停止。");
  run("git", "cliff", "--tag", releaseTag, "-o", "CHANGELOG.md");
  run("pnpm", "exec", "prettier", "--write", "CHANGELOG.md");
  for (const check of ["format:check", "lint", "test", "build"])
    run("pnpm", check);
  run("git", "add", "package.json", "pnpm-lock.yaml", "CHANGELOG.md");
  run(
    "git",
    "commit",
    "--only",
    "-m",
    `chore(release): ${releaseTag}`,
    "--",
    "package.json",
    "pnpm-lock.yaml",
    "CHANGELOG.md",
  );
  run("git", "tag", "-a", releaseTag, "-m", releaseTag);
  run("git", "push", "--atomic", "hibbb", "main", `refs/tags/${releaseTag}`);
  mainPublished = !dryRun;
  run("git", "switch", "dev");
  run("git", "merge", "--ff-only", "main");
  run("git", "push", "hibbb", "dev");
  console.log(
    dryRun
      ? "预览完成。"
      : `${releaseTag} 已推送，dev 已同步。请检查 Vercel 部署结果。`,
  );
} catch (error) {
  console.error(`发布已停止：${error.message}`);
  if (mainPublished) {
    console.error(
      "main 和版本标签已推送。请完成 dev 同步：git switch dev → git merge --ff-only main → git push hibbb dev。",
    );
  } else {
    console.error(
      "请用 git status 检查当前状态。修复错误后从失败步骤继续，已有发布提交或标签应沿用。",
    );
  }
  process.exitCode = 1;
}
