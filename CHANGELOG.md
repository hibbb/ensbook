# Changelog

所有重要的变更都会记录在此文件中。
格式遵循 [Conventional Commits](https://www.conventionalcommits.org/)。

## v3.6.7

### <!-- 0 -->🚀 Features

- persist OpenSea quotes in IndexedDB and extend cache lifetimes

### <!-- 1 -->🐛 Bug Fixes

- restore sticky table headers, home layout and typography

### <!-- 5 -->🎨 Styling

- refine responsive layouts and clean up the env template

## v3.6.6

### <!-- 1 -->🐛 Bug Fixes

- link by ENS name for all statuses except Available

### <!-- 7 -->⚙️ Miscellaneous Tasks

- v3.6.6

## v3.6.5

### <!-- 4 -->⚡ Performance

- use variable Quicksand and WOFF2 assets to reduce font downloads

### <!-- 7 -->⚙️ Miscellaneous Tasks

- v3.6.5

## v3.6.4

### <!-- 0 -->🚀 Features

- prioritize full names and adapt columns to available space

### <!-- 1 -->🐛 Bug Fixes

- keep labels up to 10 characters on one line without ellipsis

### <!-- 7 -->⚙️ Miscellaneous Tasks

- v3.6.4

## v3.6.3

### <!-- 0 -->🚀 Features

- show full ENS names and dashboard hints on hover

### <!-- 1 -->🐛 Bug Fixes

- keep the current page after deleting a name

### <!-- 3 -->📚 Documentation

- align English and Chinese READMEs with current ENSBook behavior

### <!-- 4 -->⚡ Performance

- isolate search input updates from the name list

### <!-- 7 -->⚙️ Miscellaneous Tasks

- v3.6.3

## v3.6.2

### <!-- 1 -->🐛 Bug Fixes

- 保留冲突的历史元数据并隔离批量添加中的无效名称
- 避免旧缓存误判注册状态和按所有者筛选时误删名称
- 自动刷新信息看板的管理与解析地址并防止复制旧地址

### <!-- 7 -->⚙️ Miscellaneous Tasks

- 忽略根目录的 AGENTS.md
- v3.6.2

## v3.6.1

### <!-- 0 -->🚀 Features

- 优化手机端表格布局与按需加载

### <!-- 1 -->🐛 Bug Fixes

- 调整状态表头间距和看板备注位置

### <!-- 7 -->⚙️ Miscellaneous Tasks

- v3.6.1

## v3.6.0

### <!-- 0 -->🚀 Features

- 增加可展开的名称信息看板并复用表格数据
- 按需加载名称管理和解析信息
- 在信息看板识别 ENS V2 解析器和子注册表
- 增强信息看板的市场订单与成交记录
- 将名称信息看板改为独立弹窗
- 完善信息看板布局与主表刷新展示
- 完善 ENS 操作提示和看板地址显示
- 扩展 ENS 名称的相关网站入口

### <!-- 1 -->🐛 Bug Fixes

- 稳定列表和信息看板的后台刷新展示

### <!-- 7 -->⚙️ Miscellaneous Tasks

- 收窄私有文件的 Git 忽略规则
- v3.6.0

## v3.5.5

### <!-- 2 -->🚜 Refactor

- 使用 USD 展示溢价并移除 ETH 汇率换算

### <!-- 7 -->⚙️ Miscellaneous Tasks

- v3.5.5

## v3.5.4

### <!-- 1 -->🐛 Bug Fixes

- 补齐宽限期名称的可靠持有人信息
- 将批量删除分类从包装状态改为名称版本

### <!-- 7 -->⚙️ Miscellaneous Tasks

- v3.5.4

## v3.5.3

### <!-- 0 -->🚀 Features

- 接入 V2 正常及宽限期名称市场报价

### <!-- 1 -->🐛 Bug Fixes

- 按可见范围加载市场报价并取消失效请求
- 优化市场报价缓存重试并细化查询失败提示

### <!-- 5 -->🎨 Styling

- 将 Action 栏占位符改为左对齐

### <!-- 7 -->⚙️ Miscellaneous Tasks

- v3.5.3

## v3.5.2

### <!-- 10 -->💼 Other

- 增加单命令发布脚本与回归测试

### <!-- 3 -->📚 Documentation

- update changelog for v3.5.1

### <!-- 7 -->⚙️ Miscellaneous Tasks

- v3.5.2

## v3.5.1

### <!-- 1 -->🐛 Bug Fixes

- 修复账户页面中的 Account 标签仅显示地址的问题
- 替换 DNS 查询服务及图标为 DNBrowser
- 兼容异常历史名称并修正保存失败提示
- 限制空备注提交并安全清理无用元数据

### <!-- 3 -->📚 Documentation

- update changelog for v3.5.0

### <!-- 5 -->🎨 Styling

- 统一骨架屏点位符样式，修改删除题头图标

### <!-- 7 -->⚙️ Miscellaneous Tasks

- 审查代码并修复问题

## v3.4.0

### <!-- 0 -->🚀 Features

- 增加按照域名版本进行筛选的功能

### <!-- 2 -->🚜 Refactor

- adapting to ensv2, step 2
- adpating to ensv2, step 3
- adpating to ensv2, step 4

### <!-- 3 -->📚 Documentation

- update changelog
- updated README

### <!-- 4 -->⚡ Performance

- 实现不同数据分级分步加载

### <!-- 5 -->🎨 Styling

- 改进一些 UI 展示的细节

### <!-- 7 -->⚙️ Miscellaneous Tasks

- restore main.tsx from temp

## v3.3.0

### <!-- 3 -->📚 Documentation

- update changelog for v3.2.10

## v3.2.10

### <!-- 2 -->🚜 Refactor

- adapting for ensv2

### <!-- 3 -->📚 Documentation

- update changelog for v3.2.9

## v3.2.9

### <!-- 1 -->🐛 Bug Fixes

- 移除废弃的 opensea api 接口，使用新接口

### <!-- 3 -->📚 Documentation

- update changelog for v3.2.8

### <!-- 4 -->⚡ Performance

- 利用可视区域懒加载和全局限流队列，降低 429 限流频率

## v3.2.8

### <!-- 1 -->🐛 Bug Fixes

- 可注册域名的挂单和出价实际上都是无效的，过滤这些信息，避免误导用户
- 修复“已释放”域名仍然会显示在账户持有列表中的问题

### <!-- 2 -->🚜 Refactor

- 将 viem wagmi connectkit react-query 升级到最新版本，做好支持 ENSv2 的准备

### <!-- 3 -->📚 Documentation

- update changelog for v3.2.7

### <!-- 5 -->🎨 Styling

- 使用“截断 + 悬浮提示”策略处理超长域名的显示

## v3.2.7

### <!-- 0 -->🚀 Features

- 实现 “RPC Fallback” 机制，提升抗风险能力

### <!-- 3 -->📚 Documentation

- update changelog for v3.2.6

### <!-- 4 -->⚡ Performance

- 检查 无效的/未使用/重复的 代码片段并进行优化
- 将硬编在文件中的常量悉数提取到常量配置文件中
- 整理常量和环境变量配置文件，提高可读性

## v3.2.6

### <!-- 0 -->🚀 Features

- 语义化域名洞察，实现为集合名称打标记

### <!-- 2 -->🚜 Refactor

- 配置化组件，将 “业务逻辑判断” 从底层组件剥离，转交给顶层页面组件（Home, Mine, Account）通过 “配置参数” 来控制
- 1. 数据结构升级；2. 将存储版本从 v2 升级到 v3，并处理数据迁移

### <!-- 3 -->📚 Documentation

- update changelog for v3.2.5
- 清理低价值的注释信息

### <!-- 4 -->⚡ Performance

- 增强 userStore 迁移逻辑的健壮性

### <!-- 7 -->⚙️ Miscellaneous Tasks

- 在 Account 页面不显示“点击查看账户持仓”的提示

## v3.2.5

### <!-- 1 -->🐛 Bug Fixes

- 当表格数据为空或只有一条时，等级筛选器变灰并禁用，保持 UI 交互的一致性

### <!-- 3 -->📚 Documentation

- update CHANGELOG for v3.2.4

### <!-- 4 -->⚡ Performance

- 在 Account 页面中，移除冗余的链接和排序筛选逻辑

## v3.2.4

### <!-- 0 -->🚀 Features

- 实现在其他页面轻松向 Home 页添加域名的功能

### <!-- 1 -->🐛 Bug Fixes

- 在 ETH, WETH 之外，增加对 "USDC", "USDT", "DAI" 价格的支持

### <!-- 2 -->🚜 Refactor

- 重构 useNameTableView，拆分出 useOwnerStats 和 useTableStats
- 优化 Home 页面添加域名时的显示逻辑，采用：本地数据驱动 + 远程数据填充
- 重构 pages 中的页面，创建 NameListView 容器组件封装公共代码
- 封装 ControlHeader 和 ControlCell，同时取代旧的 DeleteHeader

### <!-- 3 -->📚 Documentation

- update changelog for v3.2.3
- 矫正账户页面中查询识别符的名称，以“账户”作为识别符

### <!-- 4 -->⚡ Performance

- 移除 canDelete Prop，改用函数引用的真值检测，消除逻辑冗余

### <!-- 5 -->🎨 Styling

- 提升最右侧管理列的表现细节
- 同步微调 MarketCell 中的 Tooltip 样式
- 初步完成 UI 圆角化
- 仅保留表头吸顶效果，移除其他吸顶及 topOffset 相关逻辑
- 在不显示分页栏时，通过 CSS 动态控制表格最后一行的圆角
- 调整骨架屏样式，使其高度一致，长度更合理

## v3.2.3

### <!-- 0 -->🚀 Features

- 加入 Optimistic Updates 解决 The Graph 索引延迟导致的用户体验问题
- 在注册过程中引入 “放弃” 当前注册流程的机制

### <!-- 2 -->🚜 Refactor

- 将“倒计时结束”与“发起注册交易”解耦，避免重复发起交易请求
- 调整注册时间排序循环次序，优先降序

### <!-- 5 -->🎨 Styling

- 调整 index 列和溢价的字重
- 使用 font-semibold 替换 font-bold；connectKit 字重恢复默认值

### <!-- 7 -->⚙️ Miscellaneous Tasks

- 移除未使用的 currentAddress 信息，保持代码清洁

## v3.2.2

### <!-- 0 -->🚀 Features

- 为本地的 metadata 数据加入垃圾回收

### <!-- 3 -->📚 Documentation

- update changelog for v3.2.1

### <!-- 5 -->🎨 Styling

- 规范化字体和颜色，引入等宽字体 DM Mono
- 移除未使用的字体文件
- 仅保留必要字体及其预加载，调节个别字重字号

## v3.2.1

### <!-- 0 -->🚀 Features

- 允许用户在注册时指定域名接收者地址
- 允许用户在注册时指定域名接收者的 ENS 名称

### <!-- 1 -->🐛 Bug Fixes

- 在 home 页面添加名称时，按需更新 createdAt 信息，避免其影响插入位置

### <!-- 3 -->📚 Documentation

- add changelog for v3.2.0
- 将一些使用 domain 的地方更新为 name

### <!-- 5 -->🎨 Styling

- 统一遮罩背景模糊为 blur(4x)；更改注册提示图标为购物车 🛒

### <!-- 7 -->⚙️ Miscellaneous Tasks

- 在索引表格内移除双击重置标记的功能
- 增强 ProcessModal 窗口的持续性，仅允许通过按钮关闭

## v3.2.0

### <!-- 0 -->🚀 Features

- 设计数据结构
- 构建数据服务，包括 API 服务和 Hook
- 初步实现市场价格透视功能，显示最佳挂单和出价
- 完成市场透视功能，表格增加专属列

### <!-- 1 -->🐛 Bug Fixes

- 处理合并时的关于 ActionCell 的一处遗漏

### <!-- 2 -->🚜 Refactor

- 将单页展示数量提取为常量
- 采用极简价格数据，更换为 opensea 单一数据源
- 调整优化数据获取逻辑，成功获取价格信息
- 避免表格无脑重绘
- 提高价格信息加载速度，优化该列骨架屏显示逻辑

### <!-- 3 -->📚 Documentation

- update changelog for v3.1.0
- 按照 v3.1.0 特性更新 README 文档
- 将默认语言调整为英文

### <!-- 5 -->🎨 Styling

- 修改删除按钮颜色
- 将状态栏排序按钮修改为形象化图案
- 调整表格样式，主要是市场列

### <!-- 7 -->⚙️ Miscellaneous Tasks

- add git-cliff configuration

## v3.1.0

### <!-- 0 -->🚀 Features

- 增加 Account 页面，用于显示账户持仓信息
- 为注册和续费增加日期选择模式
- 在 设置>数据管理 增加一键清空自定义数据功能
- 为 Account 页面增加一个返回按钮
- 实现按所有者进行筛选
- 更新批量续费的函数调用逻辑，支持新的 Advanced Bulk Renew 合约
- 增加“按日期”批量续费，支持将多个域名续费至相同的过期时间

### <!-- 1 -->🐛 Bug Fixes

- 补充更新 cells 中各文件中的 i18n 引用键值
- 修复集合名称显示问题
- 修正作者 X 链接地址
- 修复一个未及时更新的文本引用
- 规范化两处说明文字
- 解决 React Router 刷新 404 问题 & 生产环境屏蔽 Source Maps
- 修复 Home 和 Mine 页面清空时，视图状态未清理的情况
- 更新一处语言包调用

### <!-- 10 -->💼 Other

- 更新版本号，v3.0.3: 正式测试版本
- eb 重构基本完成，v3.0.6，将启动增量开发

### <!-- 2 -->🚜 Refactor

- 整理页面代码并提取公用代码
- 移除对测试网的支持
- 重构视图状态清空逻辑，在 useNameTableView 中引入“事件监听机制”
- 简化“仅显示我的”按钮显示和提示逻辑
- 清理多余的数据统计结构
- 优先显示表格中的 ens 主名称，延迟显示筛选框中的
- 将“仅显示有备注的”按钮转移到 Nameheader 的筛选框中
- 更新批量续费合约地址和 ABI
- 对 ProcessModal 进行重构，避免单文件代码过于复杂
- 调整优化注册和续费时 Modal 内容的显示逻辑

### <!-- 3 -->📚 Documentation

- 更新语言包，使用“域名”代替“名称”

### <!-- 5 -->🎨 Styling

- 优化颜色标记的相关称呼
- 改善 Account 页面显示内容和样式，增加持仓总数
- 调整个别样式，对移动端更友好
- 统一筛选操作样式，修复显示异常
- 调整备注图标空间
- 防过期和删除按钮颜色个性化
- 调整表格显示样式

### <!-- 7 -->⚙️ Miscellaneous Tasks

- 更新 README.md 并增加 README.zh.md
- 创建 truncateAddress 函数，替换 4 处类似的硬编码逻辑
- 提取 formatDate 和 displayNumber 到 format.ts 供全局引用
- 规范几个名称和样式
- 优化个别文本的语义
- 整理 VITE_ENS_REFERRER_HASH
- merge dev into main

## v3.0.2

### <!-- 0 -->🚀 Features

- 支持通过 @/# 地址反查 ENS 域名并优化删除体验
- 增强地址搜索模式并优化名称列交互体验
- 增加按状态进行批量删除的功能
- 实现表格内单域名注册续费功能绑定并优化批量删除交互
- 在页面中透传筛选计数统计到 NameTable
- 增加名称按长度和包装状态进行筛选的功能
- 在删除下拉框中增加按照名称长度和是否包装进行删除的选项
- 数据安全与迁移：本地数据的导入/导出功能
- 增加名称备注功能
- 在应用的设置区域增加关于信息
- 安装 Radix UI，创建 Tooltip 和 Popover 通用组件
- 智能日历集成，实现“防断供”提醒系统
- 初步实现分页功能
- 增强表格交互体验与数据安全性
- 持久化用户视图偏好并增强存储异常捕获
- 添加智能堆叠的“视图状态胶囊”，用于一键恢复默认视图
- 增加 changelog.md
- 添加 "自由飞翔" 功能
- 增强 Mine 页面与导航逻辑，增加设置 Mine 页为首页的选项
- 将外部链接文本替换为服务商 Logo 图标
- 添加域名等级颜色标记功能，优化视图重置栏交互及本地更新性能
- 添加 i18n 文本国际化能力，支持中英文切换
- 在设置页面启用语言切换功能

### <!-- 1 -->🐛 Bug Fixes

- 修复 ENS 名称显示故障并优化表格吸顶交互
- 在 Home.tsx 确保列表清空时视图配置同步重置
- 修复删除 linkOwners 后的遗留逻辑
- 清空“我的集合”时，一并销毁视图状态
- 消除 usePremiumEthPrice 的冗余计时器
- 修复“仅显示备注的名称”显示异常
- 移除多余的 content 传导

### <!-- 10 -->💼 Other

- connectkit button & balance
- connectkit button & balance, add .env
- 拆分 Home.tsx
- 改进批量请求的参数，保证并发请求获取数据的准确性
- 统一筛选下拉菜单的 ui
- 在 TableRow 各单元格中启用 Tooltip
- 在 TableHeader 各单元格中启用 Tooltip
- 完善 fetchLabels 及其 fetchDomainsByAddresses 逻辑，不再显示过期释放的名称
- 智能日历集成代码优化
- 所有 Modal 类文件统一风格，并基于 BaseModal 创建
- 优化骨架屏显示逻辑
- 为名称的状态列表补充 Unknown 状态，并同步更新相关逻辑
- 规范集合名称和路径
- 移除按长度排序，增加按注册时间排序
- 优化删除时骨架屏的显示逻辑；增加 isRegistrable 及其使用
- 统一备注信息命名为 memo/memos，将 level 默认值调整为 0
- 修复骨架屏显示逻辑，已正常
- 修复筛选按钮工作和显示逻辑
- 定期优化，重命名 useNameTableLogic 等
- 撰写 README.md
- 复用 vite 常量加强数据一致性
- 丰富 title 显示细节，重命名 bip39 club
- 简化用户输入字符串的分解逻辑，降低认识成本
- 菜单逻辑简化，将 "Mine" 作为常驻功能入口
- 更新开发脚本及 Node 引擎版本要求
- 上线前测试 preview 版本，v3.0.2

### <!-- 2 -->🚜 Refactor

- optimize table rendering performance and enhance sort logic
- 优化列表删除体验并修复数据一致性问题
- 重构数据存储层以支持上下文隔离并优化性能
- 域名自定义数据跟随域名，而非视图，统一为同步策略（即 Global Metadata）
- 防止频繁读写 localStorage 造成卡顿，采用：内存缓存 + 持久化同步

### <!-- 5 -->🎨 Styling

- 改进 wrapped 名称显示样式
- 添加 prettier 和 editorconfig 配置以统一代码格式
- 其他在此次开发标准化过程中修改或格式化的内容
- 调整优化溢价期价格显示模式
- 调整与已经连接钱匹配信息的显示方式
- 整理语言包并更新文本引用

### <!-- 7 -->⚙️ Miscellaneous Tasks

- 初始化 husky 和 commitlint 以执行提交信息校验
- 添加支持 Node 22 和 pnpm 的 GitHub Actions 工作流
- 移除 commit-msg 中即将废弃的旧版引导代码
- 个性化 lookups 各链接的 tooltip 提示语
- 在 Prettier 中忽略 pnpm-lock.yaml 文件
- 整理功能升级后一些零散代码

---

Book Your ENS Names at ENSBook.
