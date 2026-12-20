# 维护与更新指南（MAINTENANCE）

本文件记录**内部维护规范**：发布前 checklist、真机截图采集清单、Showcase 素材更新流程。面向读者的展示素材放在 [`showcase/`](showcase/README.md)，历史「验收证据」截图仍在 `docs/evidence/`。

## 现有展示素材

| 文件 | 说明 |
|---|---|
| [`docs/showcase/overview.svg`](showcase/overview.svg) | H.D.D. System 六大模块功能总览矢量图（1200×860，README 顶部直接展示，可任意放大不糊） |

## 截图清单（待真机采集）

按下列固定文件名补进本目录，README 按需引用；每次大改 UI 后只需重拍受影响的几张。

| 文件名 | 画面 / 需要切换到的状态 |
|---|---|
| `01-hero-sidebar.png` | 展开侧栏 + `H.D.D. 矩阵` 背景 + 一条 Fairy 气泡，展示整体氛围 |
| `02-sidebar-panels.png` | 左侧 4 枚绝区零功能键 + `更多` 展开（固定/插件入口/创建插件） |
| `03-viewtabs-glider.png` | 顶栏页签特写（对话/轨迹/统计，底平顶凸明黄滑块） |
| `04-bg-presets.png` | 4 套简约背景四宫格（矩阵 / 录像店 / 敲敲点阵 / 纯黑） |
| `05-mindscape-belle-blue.png` | `铃·幽蓝` 影画背景全屏效果 |
| `06-mindscape-belle-mono.png` | `铃·黑白` 影画背景 + 纯黑白开关 |
| `07-mindscape-wise-blue.png` | `哲·幽蓝` 影画背景 |
| `08-rainbow-quip.png` | 日常随机怪话气泡（右上 Fairy 圆球弹出，长台词完整展示） |
| `09-receipt.png` | Random Play 电费小票展开态 + 电费单 |
| `10-settings-console.png` | 原生设置窗中的 `H.D.D. Console` 三页设置（基础外观） |
| `11-icon-customizer.png` | 「自定义侧栏图标」点选 18 枚图标 / 上传本机 SVG 面板 |
| `12-send-plane.png` | 输入框三层同心圆 + 矢量小纸飞机发送键特写 |
| `13-knockknock-card.png` | 敲敲选择卡（皇家蓝分体模式）+ 敲敲 IM 气泡 |
| `14-win-sidebar.png` | Windows 全窗排版仍待采集；标题栏展开/收起已分别存为 `docs/evidence/windows-caption-expanded.png` 与 `windows-caption-collapsed.png` |
| `15-macos-eous-fullscreen.png` | 待 macOS 真机采集：伊埃斯位于另一 App 的原生全屏 Space，验证 `fullScreenAuxiliary` 且不抢焦点 |

### 采集与压缩约定

- **尺寸**：宽度统一 1600px（特写可 1200px），PNG 或 WebP；
- **体积**：单张尽量压到 ≤ 400KB（`sips -s format jpeg -s formatOptions 82` 或任意在线 WebP 转换）；
- **状态复现**：背景在 `⚙ → H.D.D. Console → 基础外观 → 对话背景` 选；敲敲卡在设置 `敲敲框模式` 切 `分体`；`Fairy 与动效 → 日常随机怪话` 先设为 `活跃` 可快速复现；
- **macOS 采集**：`⌘⇧4` 再按空格点窗口（带阴影高清截整窗），或 `⌘⇧4` 框选局部特写；
- **Windows 采集**：`Win+Shift+S` 窗口截图或 `Alt+PrintScreen`。

## 更新规范

1. 改动界面后，先跑 `npm run verify` 确认测试通过；
2. 比对上面清单，只重拍受到影响的截图；
3. 在 [`CHANGELOG.md`](../CHANGELOG.md) 顶部追加一条 `Unreleased` / 新版本记录（一句话写清楚改了啥）；
4. 若新增了背景预设、图标或快捷键，同步更新 [`overview.svg`](showcase/overview.svg) 与 [`README.md`](../README.md)；
5. 提交建议：`docs(showcase): 更新 vX.Y.Z 视觉预览`，发正式版时打 tag（如 `v1.0.1`）。

## Windows 原生伊埃斯发布

开发目录首次启用会通过 .NET 9 SDK 构建到用户缓存；`npm run test:native:win` 可单独验证原生 ready 与退出链路。正式发布若要免除用户的 .NET SDK 依赖，请按目标架构生成完整 self-contained 目录，例如：

```powershell
dotnet publish skin/desktop/win/EousNative.csproj -c Release -r win-x64 --self-contained true -o skin/desktop/win/publish/win-x64
```

ARM64 改为 `win-arm64`。Host 优先读取上述发布目录；不要只复制 EXE，WebView2 Runtime 仍由系统提供。`bin/`、`obj/` 是本地构建缓存，不进入版本控制。

## 示意图规范

- **纯矢量 SVG**优先：文字用 `'PingFang SC','Microsoft YaHei','Noto Sans SC',sans-serif`，配色坚持绝区零三主色（`#0b0d12` 深炭底、`#d8ef3b/#ffe600` 荧光黄绿、`#1e62ff` 皇家蓝）；
- 宽度固定 1200px、2 倍屏也锐利；所有文字保留为真实 `<text>`，方便后续改文案。
