# Changelog

所有重要的变更都会记录在此文件中。
格式遵循 [Conventional Commits](https://www.conventionalcommits.org/)。

## Unreleased

### 功能与行为调整

- 兼容 ENSv1、ENSv2 新注册与迁移名称，区分协议版本和 V1 包装状态。
- 按名称版本判断生命周期、所有者与当前注册资格，保留有历史证据的“已释放”状态。
- 操作栏通过官方 ENS App 完成注册与续费，分别使用 register、renew-v1、renew 路径。
- 移除 EB3 内的钱包连接、自建注册、续费及批量续费流程。Mine 继续按保存的名称、地址与同所有者规则工作。
- 移除名称元数据详情按钮、注册偏好设置及 ENSVision 链接。

### 修复与健壮性

- 修复极大到期值导致生命周期误判、无效日期导致渲染崩溃的问题。
- 修复 V2 同所有者反查，持有列表支持超过 1,000 条记录的分页查询。
- 改善 RPC、子图和市场数据请求的超时、取消、失败提示与重试处理。
- 后台刷新失败时保留最近成功结果，未知状态不推断为可注册。
- 修正 V2 NFT 链接及 V1 市场查询中的合约参数，暂不显示 V2 市场报价。
- 兼容旧筛选与用户数据备份，防止无法解析的数据被自动覆盖，写入失败时保持缓存一致。
- 区分正常取消、超时警告与请求错误，避免记录含 key 的原始请求异常。

### 依赖与维护

- 移除 ConnectKit、Wagmi 及钱包连接相关依赖，RPC 和价格读取使用 Viem 与 React Query。
- 只读 ABI 集中维护在 src/abis/index.ts，移除钱包配置和专用生成代码。
- 更新中英文说明，明确当前功能、官方链接、数据限制与环境变量。

## v3.2.8

### <!-- 1 -->🐛 Bug Fixes

- 可注册域名的挂单和出价实际上都是无效的，过滤这些信息，避免误导用户
- 修复“已释放”域名仍然会显示在账户持有列表中的问题

### <!-- 2 -->🚜 Refactor

- 将 viem wagmi connectkit react-query 升级到最新版本，做好支持 ENSv2 的准备

### <!-- 3 -->📚 Documentation

- update changelog for v3.2.10

---

Book Your ENS Names at ENSBook.
