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
  <a href="https://wagmi.sh/">
    <img src="https://img.shields.io/badge/Wagmi-v3-grey?style=flat-square" alt="Wagmi">
  </a>
  <a href="https://vitejs.dev/">
    <img src="https://img.shields.io/badge/Vite-Fast-yellow?style=flat-square&logo=vite" alt="Vite">
  </a>
</p>

---

## 📖 简介

**ENSBook** 是一款坚持 **Local-First（本地优先）** 哲学的 ENS 域名管理终端。

ENSBook 读取以太坊主网合约和 The Graph 索引，兼容 ENSv1 与 ENSv2 名称。关注列表、备注、等级和视图偏好保存在浏览器本地，注册与续费通过名称对应的官方 ENS App 页面完成。

## ✨ 核心特性

### ⚡ **极速批量检索**

- **Web Worker 引擎**：内置多线程解析器，支持文本、地址、混合格式的毫秒级处理。无论是粘贴 10 个还是数百个域名，界面始终流畅不卡顿。
- **智能分类**：自动识别并分类处理普通域名、以太坊地址及特定持仓查询（`@example.eth`）。

### 🔍 **智能表格视图**

- **多维筛选**：支持按 **状态**（可用、宽限期、溢价等）、**长度**、**包装状态**、**所有者** 以及 **备注** 进行组合筛选，精准定位目标资产。
- **即时排序**：支持按过期时间、注册时间、名称或长度对数千条数据进行毫秒级排序。
- **上下文记忆**：每个集合的视图状态（筛选/排序）独立保存，自动还原您上次的工作环境。

### ☯️ **双模工作流**

ENSBook 为不同的使用场景设计了互补的工作台：

- **首页 (草稿纸)**：自由的**临时高频操作区**。支持粘贴文本、筛选、设置提醒及一键清空。专为快速处理杂乱数据而设计。
- **我的 (资产库)**：基于**规则**（如“我的钱包地址”、“特定关键词”）定义的持久化工作台。它会自动追踪你的长期资产，并记住你的视图偏好。

### 🔒 **数据主权与备份**

- **零后端依赖**：您的**关注列表**、**私有备注 (Memos)** 及**视图偏好**完全存储在浏览器本地 (`localStorage`)。我们不收集任何用户数据。
- **完整备份方案**：支持一键导出标准 JSON 备份文件，并提供 **“合并 (Merge)”** 与 **“覆盖 (Overwrite)”** 两种恢复策略，轻松实现跨设备迁移与数据回滚。

### ENSv1 与 ENSv2

- 当前所有者、到期时间和注册资格来自同一区块的 RPC 查询，索引用于补充历史日期。
- 区分 V1 已包装、未包装和 V2 名称。所有者缺失时显示占位符，查询失败不会推断为可注册。
- “已释放”表示历史记录证实名称走完过期周期。“可注册”表示当前允许注册，历史可能不完整。
- 操作栏提供官方注册或续费链接，到期提醒支持日历导出。
- 市场报价覆盖支持的 V1 资产，V2 NFT 链接使用 Registry 返回的当前 token ID。

### 💎 **精选集合 (Curated Collections)**

- **内置访问**：预置 **999 Club** 和 **BIP39 Club** 等标志性 ENS 社区视图。
- **即时洞察**：无需繁琐配置，即可即时查看这些基石资产的注册状态、过期时间线与持有分布情况。

### 🌍 **原生国际化支持**

- **双语系统**：内置 **English** 和 **简体中文** 支持，深度适配 Web3 社区语言习惯。
- **持久化设置**：语言偏好自动保存，并在下次访问时自动加载。

## 🛠️ 技术栈

- **核心**: React 18, TypeScript, Vite
- **Web3**: Wagmi v3, Viem, ConnectKit
- **数据**: 以太坊 RPC、The Graph (GraphQL)
- **状态**: TanStack Query (React Query), Custom Local Store
- **国际化**: i18next, react-i18next
- **样式**: Tailwind CSS, FontAwesome

## 本地开发

使用 Node.js 22 或更新版本与 pnpm。执行 `pnpm install` 后运行 `pnpm dev`。
在 Vite 环境文件中配置 `VITE_ALCHEMY_API_KEY`、
`VITE_SUBGRAPH_API_KEY` 和 `VITE_WALLET_CONNECT_PROJECT_ID`，
`VITE_OPENSEA_API_KEY` 为可选配置。前端 key 对浏览器可见，
请在服务商处设置部署来源限制。

当前名称状态依赖 RPC。缺少 The Graph 时，直接名称查询仍可使用，
历史信息和地址／同所有者反查不可用。查询失败会与空结果分别展示。
后台刷新失败时保留最近一次成功结果并显示警告。

运行 `pnpm build` 构建生产版本，`pnpm lint` 执行静态检查。
修改 ABI 后运行 `pnpm wagmi:generate`。
