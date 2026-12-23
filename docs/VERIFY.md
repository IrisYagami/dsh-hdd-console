# VERIFY — H.D.D. Console 验收记录

## 2026-12-21 补充：Windows 前台全屏自动隐藏

- `UpdateFullscreenSuspension` 每 250ms 检查一次；`GetForegroundWindow` 必须可见、非最小化、非普通最大化、非本进程/桌面/任务栏，且 `GetWindowRect` 覆盖 `MONITORINFO.rcMonitor`，才判定为真全屏。
- 进入全屏：收尾拖拽、`SetWalk(0)`、清空鼠标状态、`ShowWindow(SW_HIDE)`；隐藏期间低级鼠标钩子直接 `CallNextHookEx`，游走与跟随全部停止。
- 退出全屏：连续两次判定（约 500ms 防抖）后 `ShowWindow(SW_SHOWNOACTIVATE)`，不调用 `PlaceAtCorner` / `SetWindowPos`，保持隐藏前位置且不抢焦点。
- 当前机器实测前台为 Unity 全屏游戏《星布谷地》（`UnityWndClass`，2560×1440，非最大化）时，`eous-native` 进程仍响应但主窗口句柄为 0、`IsWindowVisible=False`，确认自动隐藏命中。
- `tests/platform.test.js` 新增全屏几何、排除规则、钩子放行、隐藏冻结与原地恢复契约；在远端最新代码上 `npm run verify` 共 **29 项测试 + 3 组界面冒烟**通过，Windows 原生构建 **0 警告、0 错误**，冒烟 ready 通过。

---

## 2026-12-20 补充：小票绝区零字体

- 原票面数字使用 `Menlo, monospace`，Windows 缺少 Menlo 后回退到带衬线的 Courier New，与标题/中文不统一。
- 最终按要求将 `.hdd-ticket` 标题、标签、数字及 `.hdd-mini-bill-total` 统一到安装包自带 **`ZZZ Hongmeng Light`**（Bold 仅作缺字回退；`skin/client.js` 注册 `/dsh-hdd-console/assets/font/*.woff2`，不依赖系统字体），并启用 `font-variant-numeric: tabular-nums`。
- `tests/receipt-font.test.js` 覆盖字体变量、内置字体注册与各票面样式；`npm run verify` 共 **27 项测试 + 3 组界面冒烟**通过。
- `skin/client.js` 改动后需刷新页面或重新挂载皮肤；旧窗口不会自动重渲染已打开的小票。重新挂载后真机证据：[`docs/evidence/receipt-zzz-font.png`](evidence/receipt-zzz-font.png)。Windows 实际总账单截图确认标题、标签与数字均为细体绝区零字形，不再出现衬线回退。

---

## 2026-12-20 补充：macOS Swift SDK 自动回退

朋友机器的诊断报告确认：原生游走算法本身正常，Host 失败点是 **Swift 6.3.3 与默认 MacOSX27.0.sdk 不匹配**。显式使用本机已有 MacOSX26.5.sdk 后，独立原生实例成功 ready，33 个 tick 均为 `reduce=false / hover=false / drag=false / roam=true / running=false`，且 `frame.x` 实际变化。

本次修复：

- 默认编译遇到明确的 SDK/编译器不匹配时，枚举 CLT、Xcode 与当前 developerDir 下已有 SDK，按版本从新到旧回退；不写死 26.5。
- 默认 SDK 与候选使用 `realpathSync` 去重，覆盖 `MacOSX.sdk` 指向版本目录的符号链接。
- 普通源码错误立即停止，不通过重试掩盖；默认 SDK 成功时不做额外探测。
- Swift 编译日志同时保留首尾各 4000 字符，避免长 module-flags 尾行截掉不匹配证据。
- 每次编译使用独立输出；120 秒硬超时立即返回 `ETIMEDOUT`，再回收 swiftc/frontend 进程组，不依赖 `close`，也不会与后续构建共用输出文件。
- `tests/macos-sdk.test.js` 覆盖默认成功、27.0 失败后 26.5 成功、符号链接去重、版本排序、普通错误不重试、硬超时与独立输出等路径。

验证：`npm run verify` 共 **19 项测试 + 3 组界面冒烟**通过；Windows 原生 ready 冒烟继续通过。当前执行机不是 macOS，**自动回退仍须在朋友机器更新插件后做一次关闭/开启原生伊埃斯的真机复核**。

---

## 2026-12-20 补充：Windows 原生拖拽输入

- 移除 `WS_EX_TRANSPARENT` 与整窗异步 hover 开关。renderer 将当前 SVG（含样式）转换为 alpha bitmask，仅交给原生输入判定；给顶层与 3 个 WebView2 子窗口安装 `WM_NCHITTEST` 子类，透明处穿透，首个按下不等待脚本命中。
- 安装 `WH_MOUSE_LL` 低级鼠标钩子：仅吞掉命中角色像素的左/右键按下与松开；拖拽中的 `WM_MOUSEMOVE` 正常放行，避免冻结系统光标，原生端据此移动窗口。钩子安装时旧 `GetAsyncKeyState` 轮询与 `SetCapture` 均停用，避免误判松开或抢占输入。
- 右键直接切换「暂停游走 / 恢复游走」，不需要单独菜单。原生释放通过专用 `drag-ended` 单向通知 renderer 清理本地状态；macOS 没有该桥时保持原行为。
- 用户反馈走路时腿部闪烁后，确认根因是腿部掩码变化触发 `SetWindowRgn(..., redraw=true)`；现已完全移除窗口区域重绘，掩码更新只影响输入命中，不再裁剪或重绘角色。掩码采用尺寸与总像素双重上限，覆盖 300% / 400% DPI。
- `tests/platform.test.js` 新增输入、钩子、命中与释放契约回归；完整 `npm run verify` 共 **26 项测试 + 3 组界面冒烟**通过。
- Windows 原生程序独立构建为 **0 警告、0 错误**；冒烟确认 `hitMask` 非空、`WM_NCHITTEST` 子类安装 3 个窗口、低级鼠标钩子安装成功，且源码中不再存在 `SetWindowRgn`。
- 真实鼠标确认由使用者在本机进行；macOS 真机仍未验证。

---

## 2026-12-19 补充：Windows 平台适配（BUILD 235 / DSH 0.3.0-rc.4）

- `npm run verify`：9 项单元/契约测试及 console / shell / interaction 冒烟全部通过；检查范围包含根 Client/Host 与 `skin/client.js`、`skin/index.js`。
- `dotnet build … --no-restore`：Windows 原生伊埃斯 **0 警告、0 错误**。
- `npm run test:native:win`：独立原生进程完成 WebView2 初始化，收到 `{"type":"ready"}`，stdin 关闭后正常退出。
- 正式 Host 已拉起 `eous-native.exe`，页面内伊埃斯与原生错误提示按契约隐藏。
- 真机后台点击侧栏开关完成一次收起/展开：收起时按钮仍在「应用」左侧，新会话位于其后且桌面菜单右移；展开后布局恢复。

真机证据：

| 截图 | 证明 |
| --- | --- |
| `docs/evidence/windows-caption-expanded.png` | Windows 展开态：侧栏按钮在「应用」左侧，不再停留在 H.D.D. 牌匾旁 |
| `docs/evidence/windows-caption-collapsed.png` | Windows 收起态：按钮仍在标题栏，新会话与桌面菜单依次排列 |

平台边界：macOS 已加入 `fullScreenAuxiliary`，但当前验收机为 Windows，**macOS 原生全屏 Space 尚未真机验证**。Windows 的验证覆盖透明置顶宿主与就绪链路，不据此承诺覆盖真正的独占全屏游戏或受保护直呈画面。

---

> 所有结论来自真机（桌面 profile）截图 + `/diag` 几何/形状上报，不是本地 mock。
> 最近一次：**build 54**，2026-12-02。

## 1. 环境

- DSH Desktop `0.2.2-rc.5`，profile `desktop`
- 插件以 `link:` 方式装进 profile，bundle `dsh-hdd-console`，insert id `hdd-console-core`
- Host 路由：`/dsh-hdd-console/health`、`/diag`、`/version`、`/dev-mode`、`/assets`
- 皮肤 `dsh-fairy-hdd` 同时安装；本项目默认只接管 sidebar / header leading / turn tail / shell overlay

## 2. 自动化检查

```bash
node --check client.js
node --check index.js
node --test tests/*.test.js      # 5 pass
node tests/console-smoke.mjs     # M1 SMOKE OK · 52 nodes
node tests/shell-smoke.mjs       # C2 SHELL SMOKE OK · 66 nodes
```

`tests/model.test.js` 覆盖真实快照字段（`workspaceId` / `sessionIds` / `byId` / `retainedBy.mainView`）。

## 3. 真机证据

| 截图 | 证明 |
| --- | --- |
| `docs/evidence/m1-console.png` | 整栏替换后的侧栏：牌匾、新会话、面板、搜索、工作区树、页脚；窗口红绿灯不被遮 |
| `docs/evidence/m2-actions.png` | 会话 `⋯` / 右键菜单、工作区右键菜单、重命名对话框 |
| `docs/evidence/m2-archive.png` | 三格面板（插件 / 自动化任务 / 更多）与归档入口 |
| `docs/evidence/c3-composer.png` | composer 边框 + 角标 + `H.D.D. // TRANSMIT` 竖标 |
| `docs/evidence/c4-turnstamp.png` | 每轮记录戳 `▣ #61 · 43s · 5 步` |
| `docs/evidence/m3-search.png` | 命令面板 + 本部署禁用 session search 的显式提示 |
| `docs/evidence/m3-palette-nav.png` | 面板键盘高亮（↑/↓/Enter/Esc） |
| `docs/evidence/console-settings.png` | 全局 Console 设置弹层（外壳/侧栏/网格/印章） |

`/diag`（build 54）：

```json
{
  "phase": "M1",
  "error": null,
  "counts": { "workspaces": 4, "sessions": 64, "panels": 2, "groups": 4, "loose": 33 }
}
```

历史几何（build 36–45）：

```json
{
  "center": { "left": 280, "top": 0, "width": 1000, "height": 820 },
  "leading": { "x": 301, "y": 12, "w": 121, "h": 26 },
  "frame": { "x": 280, "y": 0, "w": 1002, "h": 822 },
  "printer": { "x": 888, "y": 3, "w": 284, "h": 51 },
  "ferry": { "x": 1214, "y": 56, "w": 42, "h": 42 },
  "stamps": 5
}
```

## 4. 数据形状（M0 探针，真实）

```text
workspaces: items[{ workspaceId, path, title, sessionIds, createdAt, updatedAt }],
            archivedSessionIds, pinnedSessionIds, state, phase, error
sessions:   ids[], byId[id] = { id, displayTitle, running, retainedBy, blank, updatedAt,
                                formatStatus, projectionValues, title, cwd }
turn tail:  { turn:{ turn, start:{time}, end:{time}, status, steps[], data }, seq, openFile }
```

- 当前会话 = `retainedBy.mainView > 0`
- 工作区内顺序用 `sessionIds`，不重排
- 本部署 `ctx.sessions.search` 返回 `ok:false`（session search disabled），面板已做降级提示

## 5. 已知限制

- **会话重命名**：宿主服务没有 rename，只有工作区 rename。
- **工作区拖拽排序**：没有 reorder 服务，只能按宿主 `updatedAt`。
- **宿主 session search**：本部署关闭，面板显示提示，只做本地标题过滤。
- **标题牌面**：`crumbs` 只有约 99px（右侧 chips 占 671px），整块替换 `conversation.session.header` 会丢 `selectView`，因此只做了 C4 替代项（turn 印章），标题仍用宿主。
- **dev 后门**：`/dev-mode` 只存 Host 内存，重启归零；发布前需要加环境变量门禁或删除。

## 6. 回退

1. 侧栏 `⚙ 设置 → 侧栏：关`（写入本机偏好并清 dev 开关，重载后回宿主侧栏）；
2. 或清 `localStorage` 的 `hdd.console.shell` / `hdd.console.sidebar`；
3. Host 重启后 `/dev-mode` 自动归零，不会把界面锁死；
4. 极端情况下从 profile 移除 bundle `dsh-hdd-console` 即可完全卸载。
