import { afterEach, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

function release(args: string[], fail = "", dirty = false, pending = false) {
  const root = mkdtempSync(join(tmpdir(), "ensbook-release-test-"));
  directories.push(root);
  mkdirSync(join(root, "scripts"));
  mkdirSync(join(root, "bin"));
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({ type: "module", version: "3.5.1" }),
  );
  writeFileSync(
    join(root, "scripts/release.js"),
    readFileSync("scripts/release.js", "utf8"),
  );
  const shim = `#!${process.execPath}
import fs from 'node:fs';
import path from 'node:path';
const command = path.basename(process.argv[1]);
const args = process.argv.slice(2);
const invocation = [command, ...args].join(' ');
fs.appendFileSync(process.env.RELEASE_LOG, JSON.stringify([command, ...args]) + '\\n');
if (invocation === process.env.RELEASE_FAIL) process.exit(1);
if (command === 'git') {
  if (args[0] === 'branch') console.log('dev');
  if (args[0] === 'status' && process.env.RELEASE_DIRTY === '1') console.log(' M package.json');
  if (args[0] === 'log' && process.env.RELEASE_PENDING === '1') console.log('chore(release): v3.5.2');
}
if (command === 'pnpm' && args[0] === 'version') {
  const versions = {patch:'3.5.2', minor:'3.6.0', major:'4.0.0'};
  fs.writeFileSync('package.json', JSON.stringify({type:'module', version:versions[args[1]]}));
}
`;
  for (const command of ["git", "pnpm"])
    writeFileSync(join(root, "bin", command), shim, { mode: 0o755 });
  const log = join(root, "commands.jsonl");
  const result = spawnSync(process.execPath, ["scripts/release.js", ...args], {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${join(root, "bin")}:${process.env.PATH}`,
      RELEASE_LOG: log,
      RELEASE_FAIL: fail,
      RELEASE_DIRTY: dirty ? "1" : "0",
      RELEASE_PENDING: pending ? "1" : "0",
    },
  });
  const commands = readFileSync(log, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as string[]);
  return {
    ...result,
    commands,
    version: JSON.parse(readFileSync(join(root, "package.json"), "utf8"))
      .version,
  };
}

it("previews release steps without changing a version or pushing", () => {
  const result = release(["patch", "--dry-run"], "", true);
  expect(result.status).toBe(0);
  expect(result.version).toBe("3.5.1");
  expect(
    result.commands.every(
      ([command, operation]) =>
        command === "git" &&
        ["branch", "status", "remote", "cliff", "log", "tag"].includes(
          operation,
        ),
    ),
  ).toBe(true);
  expect(result.stdout).toContain("v3.5.2");
});

it.each([
  ["patch", "v3.5.2"],
  ["minor", "v3.6.0"],
  ["major", "v4.0.0"],
])(
  "publishes %s only after checks and tags the release commit",
  (kind, tag) => {
    const result = release([kind]);
    expect(result.status).toBe(0);
    const commands = result.commands.map((command) => command.join(" "));
    expect(commands.indexOf("pnpm build")).toBeLessThan(
      commands.indexOf(
        `git commit --only -m chore(release): ${tag} -- package.json pnpm-lock.yaml CHANGELOG.md`,
      ),
    );
    expect(
      commands.indexOf(
        `git commit --only -m chore(release): ${tag} -- package.json pnpm-lock.yaml CHANGELOG.md`,
      ),
    ).toBeLessThan(commands.indexOf(`git tag -a ${tag} -m ${tag}`));
    expect(commands).toContain(`git push --atomic hibbb main refs/tags/${tag}`);
    expect(commands.slice(-3)).toEqual([
      "git switch dev",
      "git merge --ff-only main",
      "git push hibbb dev",
    ]);
  },
);

it("stops after a failed check before creating a release commit or push", () => {
  const result = release(["patch"], "pnpm test");
  expect(result.status).toBe(1);
  expect(result.commands.at(-1)).toEqual(["pnpm", "test"]);
  expect(
    result.commands.some(
      ([command, operation]) =>
        command === "git" && ["commit", "push"].includes(operation),
    ),
  ).toBe(false);
});

it("requires committed changes and prevents bumping over an unpushed release", () => {
  expect(release(["patch"], "", true).status).toBe(1);
  const result = release(["patch"], "", false, true);
  expect(result.status).toBe(1);
  expect(result.commands.some(([command]) => command === "pnpm")).toBe(false);
});

it("reports when main has published but dev synchronization fails", () => {
  const result = release(["patch"], "git push hibbb dev");
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("main 和版本标签已推送");
});
