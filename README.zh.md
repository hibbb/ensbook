# ENSBook (eb)

> **你的私有化、高效、智能的 ENS 资产管理专家。**

<p align="center">
  <img src="./public/logo-glasses-with-title-870-500.png" alt="ENSBook Logo" width="300">
</p>

<p align="center">
  <a href="./README.md">English</a> | <a href="./README.zh.md"><strong>简体中文</strong></a>
</p>

<p align="center">
  <a href="https://reactjs.org/">
    <img src="https://img.shields.io/badge/React-18-blue?style=flat-square&logo=react" alt="React">
  </a>
  <a href="https://www.typescriptlang.org/">
    <img src="https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&logo=typescript" alt="TypeScript">
  </a>
  <a href="https://vitejs.dev/">
    <img src="https://img.shields.io/badge/Vite-Fast-yellow?style=flat-square&logo=vite" alt="Vite">
  </a>
</p>

---

## 📖 简介

**ENSBook** 是一款坚持 **Local-First（本地优先）** 的名称观察与整理工具，支持以太坊主网的二级 `.eth` 名称。

ENSBook 读取以太坊主网合约和 The Graph 索引，兼容 ENSv1 与 ENSv2 名称。关注列表、备注、等级和视图偏好保存在浏览器本地，注册与续费通过名称对应的官方 ENS App 页面完成，钱包连接由官方 App 处理。需要观察的地址可在 Mine 中配置。

## ✨ 核心特性

### ⚡ **极速批量检索**

- **批量文本输入**：支持混合粘贴多个名称、地址和同所有者规则，以空格或逗号分隔。
- **智能分类**：自动识别并分类处理普通域名、以太坊地址及特定持仓查询（`@example.eth`）。

| 输入                   | 结果                              |
| ---------------------- | --------------------------------- |
| `alice` 或 `alice.eth` | 查询该名称。                      |
| 完整以太坊地址         | 查找该地址持有的名称。            |
| `@alice.eth`           | 查找 alice.eth 持有人名下的名称。 |

### 🔍 **智能表格视图**

- **多维筛选**：支持按 **状态**（可用、宽限期、溢价等）、**长度**、**协议版本**、**所有者** 以及 **备注** 进行组合筛选，精准定位目标资产。
- **排序**：支持按到期时间、注册时间、名称、长度、所有者或等级排序。缺失日期排在已知日期之后。
- **上下文记忆**：每个集合的视图状态（筛选/排序）独立保存，自动还原您上次的工作环境。

### ☯️ **双模工作流**

ENSBook 为不同的使用场景设计了互补的工作台：

- **首页 (草稿纸)**：自由的**临时高频操作区**。支持粘贴文本、筛选、设置提醒及一键清空。专为快速处理杂乱数据而设计。
- **我的 (Mine)**：在“设置 → 我的集合”中配置明确的名称、钱包地址及 `@name.eth` 同所有者查询规则。按保存的规则加载名称，并记住独立的筛选与排序偏好。

### 🔒 **数据主权与备份**

- **本地存储**：关注列表、私有备注、等级及视图偏好保存在浏览器的 `localStorage`。公开名称和地址查询会发送给所配置的 RPC、索引及市场数据服务。
- **完整备份方案**：支持一键导出标准 JSON 备份文件，并提供 **“合并 (Merge)”** 与 **“覆盖 (Overwrite)”** 两种恢复策略，支持在浏览器或设备之间迁移配置。清除浏览器数据前请先导出备份。

### ENSv1 与 ENSv2

- 当前所有者、到期时间和注册资格来自同一区块的 RPC 查询，The Graph 补充历史日期和地址／同所有者反查。
- 可按 V1、V2 或未知版本筛选。V2 名称带有 `v2` 角标，按包装状态批量删除仅匹配筛选结果中已确认包装状态的 V1 名称。
- 所有者列显示名称持有人，已包装名称显示包装合约内的实际持有人。持有人缺失时使用占位符。
- V1、V2 生命周期按各自宽限期计算，当前注册资格与历史生命周期分别判断。

| 状态   | 含义                                                 |
| ------ | ---------------------------------------------------- |
| 已注册 | 名称仍在注册有效期内。                               |
| 宽限期 | 名称已到期，仍处于可续费的宽限期。                   |
| 溢价期 | 宽限期已结束，仍处于临时溢价期。                     |
| 已释放 | 历史记录证实名称曾注册，且已经过宽限期和溢价期。     |
| 可注册 | 当前查询确认允许注册，历史注册信息可能缺失或不完整。 |
| 未知   | 现有数据不足以可靠判断生命周期。                     |

历史服务不可用时，曾经释放的名称可能显示为“可注册”。
“未知”本身不会被解释为可注册。

### 官方注册、续费与提醒

操作栏直接打开名称对应的官方 ENS App 页面：

| 操作        | 官方路径                                      |
| ----------- | --------------------------------------------- |
| 注册        | `https://app.ens.domains/register/{name}.eth` |
| V1 名称续费 | `https://app.ens.domains/renew-v1/{name}.eth` |
| V2 名称续费 | `https://app.ens.domains/renew/{name}.eth`    |

可续费名称的版本未知时，续费链接打开官方名称详情页。信息栏提供 ENS App 和 ENS Explorer 入口，悬浮名称可复制。
ENSBook 不提供钱包连接或交易签名。有效期内按到期时间提醒，宽限期内按续费截止时间提醒。ICS 文件包含所选提前提醒；Google 日历的通知在事件编辑页设置。

### 市场数据与外部链接

- 市场报价覆盖支持的 V1 资产，请求中明确区分 Registrar 与 NameWrapper 合约。
- V2 NFT 查询链接使用 Registry 返回的当前 token ID，目前暂不提供 V2 市场报价。
- 缺失市场数据时显示占位符，市场请求失败不会中断名称信息展示。

### 💎 **精选集合 (Curated Collections)**

- **内置访问**：预置 **999 Club** 和 **BIP39 Club** 等标志性 ENS 社区视图。
- **即时洞察**：无需繁琐配置，即可即时查看这些基石资产的注册状态、过期时间线与持有分布情况。

### 🌍 **原生国际化支持**

- **双语系统**：内置 **English** 和 **简体中文** 支持，深度适配 Web3 社区语言习惯。
- **持久化设置**：语言偏好自动保存，并在下次访问时自动加载。

## 🛠️ 技术栈

- **核心**: React 18, TypeScript, Vite
- **Web3**: Viem
- **数据**: 以太坊 RPC、The Graph (GraphQL)
- **状态**: TanStack Query (React Query), Custom Local Store
- **国际化**: i18next, react-i18next
- **样式**: Tailwind CSS, FontAwesome

## 本地开发

使用 Node.js 22 或更新版本与 pnpm。

```sh
pnpm install
pnpm dev
```

在 Vite 环境文件（如 `.env.local`）中配置以下变量：

| 变量                    | 用途                                                     |
| ----------------------- | -------------------------------------------------------- |
| `VITE_ALCHEMY_API_KEY`  | 以太坊主网 RPC，用于当前名称状态、解析和价格读取。       |
| `VITE_SUBGRAPH_API_KEY` | ENS 子图历史和地址／同所有者反查。仅直接查询名称时可选。 |
| `VITE_OPENSEA_API_KEY`  | 可选，用于 V1 市场报价。                                 |

前端 key 对浏览器可见，请在服务商处设置部署来源限制。
ENS 子图部署在 `src/config/env.ts` 中配置。

运行 `pnpm lint` 执行静态检查，`pnpm build` 在 `dist/` 中生成生产构建，
`pnpm preview` 用于本地预览生产构建。只读 ABI 统一维护在 `src/abis/index.ts`。

## 数据可用性

- 直接名称查询依赖 RPC。后台刷新失败时保留最近一次成功结果，显示警告并提供重试入口。
- 历史查询设有等待上限。缺少 The Graph 时，直接名称查询仍可使用，历史信息和地址／同所有者反查不可用。
- 反查失败与成功查询后的空结果分别展示，大型持有列表通过分页获取。
- 缺失的日期和所有者保持缺失，不填入推测值。无效日期不能用于到期提醒。
- 支持现有 V2/V3 用户数据备份。合并会组合本地与导入数据，覆盖会替换保存的配置。无法解析的本地数据保留供恢复，同时阻止自动写入覆盖。

## 发布

先提交本次开发改动，然后按版本类型执行一条命令：

```sh
pnpm release:patch
# 或 pnpm release:minor / pnpm release:major
```

可先运行 `pnpm release:patch --dry-run` 预览步骤。预览模式只读取本地 Git 状态，显示将执行的命令。

脚本使用远程 `hibbb`，同步远程分支，将 dev 合入 main，更新版本号和完整 changelog，通过格式、lint、测试和构建检查后，创建发布提交及附注标签，一次推送 main 和本次标签，最后同步并推送 dev。推送 main 会触发现有 Vercel 发布流程，部署结果需在 Vercel 核实。

实际发布要求项目改动已提交。任一步失败，脚本停止并保留现场。用 `git status` 检查后从失败步骤继续，沿用已生成的版本号、发布提交和标签。main 已推送而 dev 同步失败时，按脚本提示单独完成 dev 同步。检测到尚未推送的 `chore(release)` 提交时，脚本会要求先完成该次发布。
