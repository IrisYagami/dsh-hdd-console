# H.D.D. Console — DSH 交互核心（独立项目）

H.D.D. Console 不是皮肤。它把 DSH 的左栏、面板、工作区导航、命令入口和票据系统
按「绝区零 H.D.D. 工作台」的交互模型重做一遍，作为独立插件安装。

- 皮肤项目 `dsh-fairy-hdd` 继续负责主题、牌匾、票机、电费单、伊埃斯、开机片；
- 本项目负责**结构**：整栏导航、面板列表、工作区/会话树、页签与命令入口；
- 两者可以同时安装。默认 H.D.D. Console 关闭，直到 v0.1 可自恢复。

---


## 0. 项目范围（2026-12-02 修订）

需求是**整页 DSH 效果重写**，不是只换侧栏：顶栏、窗口 chrome、边框/背景、
页签、输入区外观、面板与命令入口都归本项目。技术上有两条路：

1. **替换 `root`**：只有一个全页座位，替换后整棵 UI 归我们，聊天/输入/设置/
   审批全部要重写。可行，但是产品级重写，不是插件改造。
2. **全页 Shell 覆盖（当前路线）**：
   - `sidebar` 整栏替换（M1，已完成）；
   - `shell.overlay` 里画 H.D.D. 顶栏 / 窗口 chrome / 全局边框与背景；
   - 宿主聊天、输入、设置保留，先重绘外壳，再逐块替换（页签、输入卡、命令面板）；
   - 任何一块都能单独回退，不会因为外壳挂了导致聊天不可用。

### Shell 分层

```
L0 背景/网格/氛围（覆盖层）
L1 顶栏：traffic-light 留白、侧栏开关、标题、模式/子智能体/后台任务、票机、眼徽
L2 左栏：H.D.D. 侧栏（M1）
L3 内容框：会话列边框、页签槽、输入卡外观、turn tail
L4 交互层：命令面板、快捷键、拖拽、右键菜单（逐块接管）
L5 可选：composer / 页签 / 聊天行的整块替换
```

### 里程碑（修订）

| 里程碑 | 交付 | 状态 |
| --- | --- | --- |
| C0 | 骨架、flag、host 路由、diag、卸载/回退 | 完成 |
| C1 | 只读侧栏（牌匾/新会话/面板/工作区树/折叠/搜索/恢复） | 完成，真机截图（docs/evidence/m1-console.png） |
| M2a | 侧栏动作：会话右键（打开/派生/归档）、工作区右键（新建/重命名）、更多入口与归档箱 | 完成，真机截图（docs/evidence/m2-actions.png、m2-archive.png） |
| M2b | 会话拖拽排序：组内、跨工作区、拖到组尾（insertSessionBefore） | 完成，DOM 验证 31 行可拖 |
| M3 | 命令面板：本地过滤 + 宿主 session search（禁用时显式提示）+ 方向键/Enter 导航 | 完成，真机截图（docs/evidence/m3-search.png、m3-palette-nav.png） |
| C4a | turn tail H.D.D. 印章：轮次 / 用时 / 步数 / 状态 | 完成，真机截图（docs/evidence/c4-turnstamp.png） |
| C4b | console 设置：外壳/侧栏/网格/回合印章偏好，全局 Shell 弹层（侧栏 ⚙ / 面板命令） | 完成，真机截图（docs/evidence/console-settings.png） |
| C2 | H.D.D. 顶栏 + 窗口 chrome：leading 替换、运行灯、命令面板（⌘K）、会话列边框、网格/警示条 | 完成，真机截图验证（docs/evidence） |
| C3 | 全页边框/背景/页签槽与过渡 | 第一层完成：网格/边框/警示条 + 页签 H.D.D. 化 + composer 边框与 TRANSMIT 标（docs/evidence/c3-composer.png） |
| C4 | 命令面板与快捷键、后台任务入口 | |
| C5 | 输入卡外观与 turn tail 的 Shell 化 | |
| C6 | 可选整块替换（composer / tabs / root） | |

## 1. 为什么必须是独立项目

宿主把 `sidebar` 作为一个整体座位注册，子座位（`sidebar.workspaces`、
`sidebar.settings`、`sidebar.panellist` 等）与这个注册绑定：

```js
ctx.slots.register({
  name: 'sidebar',
  children: { 'sidebar.workspaces': …, 'sidebar.settings': … },
  inject: injectProps,
}, SidebarRoot)
```

替换 `sidebar` 时，这些子座位一起消失。工作区区域本身是
`dsh-client-ui-workspace` 中一个近 200KB 的组件（搜索、工作区对话框、拖拽排序、
右键菜单、归档、远程访问、快捷键）。因此整栏替换 = 重新实现导航，而不是换 CSS。

## 2. 数据与动作契约

### 2.1 数据 hooks（slot standardProps）

- `useWorkspaces(selector)`：`WorkspaceSnapshot`（`items`、`sessionsByWorkspace` 等）
- `useSessions(selector)`：`SessionsSnapshot`（`byId`、`order`、`retainedBy` 等）
- `useSessionStatus(selector)`：每会话运行/等待状态
- `useSessionRetainInfo(id)`：单会话保留信息
- `usePanelInfo(selector)`：`activePanelId`
- `useContextMenu` / `useResource` / `useRemoteAccess`

> M0 探针（2026-12-02，桌面 profile）已确认真实形状：
>
> ```text
> workspaces: { items:[{workspaceId,path,title,sessionIds,createdAt,updatedAt}],
>               archivedSessionIds, pinnedSessionIds, state, phase, error }
> sessions:   { ids:[...], byId:{ [id]:{id,displayTitle,running,retainedBy,blank,
>               updatedAt,formatStatus,projectionValues,title,cwd} }, projectionsBySession }
> ```
>
> - 工作区内会话顺序用 `sessionIds`，不要按 updatedAt 重排；
> - 「当前会话」不在快照里：`retainedBy.mainView > 0` 的那条就是；
> - 会话没有 `workspaceId`，分组只能走工作区的 `sessionIds`；
> - archived 默认排除，pinned 只做标记。

### 2.2 动作服务（client services）

- `ctx.layout`：`selectPanel`、`toggleSidebar`、`beginNavigation`、`openRightbar`、`closeRightbar`
- `ctx.uiWorkspace`：`openSession`、`startSession`、`openWorkspace`、`connectWorkspace`、
  `forkSession`、`archiveSession`、`unarchiveSession`、`pickDirectory`、`listDirectory`、`createDirectory`
- `ctx.workspaces`：`create`、`rename`、`delete`、`insertSessionBefore`
- `ctx.sessions`：`fork`、`search`、`retain`
- `ctx.shortcuts`：快捷键注册（若可用）

### 2.3 替换时自己声明的子座位

`sidebar.brand.mark`、`sidebar.brand.name`、`sidebar.toggle.badge`、
`sidebar.panellist.actions`、`sidebar.workspaces`、`sidebar.settings`、
`sidebar.footer.action`、`sidebar.session.action`。

v0.1 先**只声明自己用得到的**，避免出现空座位；后续按需补齐，让其他插件仍能挂载。

## 3. 模块划分

```
client.js                 Client 半入口：feature flag、注册 sidebar、样式、diag
src/model.js              纯函数：workspace/session 树、排序、搜索、分组（可单测）
src/sidebar.js            H.D.D. 侧栏：牌匾、新会话、面板、工作区树、页脚
src/workspaces.js         工作区/会话行、折叠、搜索、菜单
src/commands.js           命令入口（快捷面板，后续）
src/theme.css             结构层样式（暗色、环形、胶囊、牌匾位置）
index.js                  Host 半：assets 路由、health、diag
docs/PLAN.md              本文件
tests/model.test.js       纯函数测试
```

## 4. 里程碑

| 里程碑 | 交付 | 验收 |
| --- | --- | --- |
| M0 | 骨架、flag、host 路由、diag、可卸载 | 安装后关闭状态不影响宿主；开关可恢复 |
| M1 | 只读侧栏：牌匾、新会话、面板、工作区树、折叠、页脚 | 与宿主会话/工作区数据一致；不写任何状态 |
| M2 | 动作：新建/打开会话、工作区分组折叠、搜索、重命名/归档/派生菜单 | 动作通过 `uiWorkspace/workspaces` 服务；失败有提示 |
| M3 | 侧栏收起态（rail）、抽屉、宽度拖动、快捷键 | 与宿主 frame 的 collapsed/width/drawer 同步 |
| M4 | 面板页签与视图入口、命令面板、后台任务入口 | 不破坏宿主 Chat/Trajectory/Stats 视图 |
| M5 | 票据/电费/开机/通讯/伊埃斯接入本核心 | 由皮肤项目提供，通过事件/服务解耦 |
| M6 | 设置页、i18n、文档、发布 | 与皮肤可独立安装/卸载 |

## 5. 安全与回滚

- 默认关闭。开关写入 `localStorage['hdd.console.enabled']`，切换后刷新。
- 侧栏内始终渲染「恢复原版侧栏」按钮：清除 flag 并 reload。
- 任何渲染异常由 `guard()` 捕获并渲染最小回退（牌匾 + 恢复按钮），不白屏。
- 开发期先在独立 profile 或关闭状态验证，再在桌面 profile 打开。

## 6. 已知风险

1. 子座位生命周期：替换 sidebar 后原注册的子座位消失；本项目的声明必须与宿主
   同名同 kind，否则其他插件（设置页、面板图标、会话行动作）会挂不上。
2. 未知 snapshot 形状：先用 diag 取样，再写 selector；禁止猜测字段。
3. 抽屉/rail 与 frame 的宽度协商：只读 `ownerProps`，不自己改布局。
4. 搜索与拖拽：宿主内部实现较重，M2/M3 分阶段做，不做假交互。
5. 皮肤共存：皮肤仍会匹配宿主 class 名，本项目启用后皮肤的部分规则会失效；
   用 `data-hdd-console` 根标记限定皮肤规则。
