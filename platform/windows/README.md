# Windows 离线宿主 · A3

C#、WPF、WebView2，目标为 Windows x64。下载 Windows 版后完整解压，双击 `TrashVsGarbage.exe`。保留旁边的三个 DLL 和 `dist/` 文件夹。无需启动开发服务器。仓库内的 `platform/windows/bin/` 未附带 `dist/` 时，会自动读取仓库根目录的构建。

## 构建与隔离验收

准备好网页依赖后，在仓库根目录执行。已有本轮构建时可跳过第一行。

```powershell
npm run build
pwsh -NoProfile -NonInteractive -File .\platform\windows\build.ps1 -Test
```

- `build.ps1` 使用系统 .NET Framework 4.8 系列的 64 位 `csc.exe` 和 WPF 程序集。省略 `-Test` 只编译宿主。无需安装 Visual Studio 或 `dotnet` SDK。
- 首次构建从 [NuGet](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4370.26) 下载微软 WebView2 SDK 1.0.4370.26，校验脚本内锁定的 SHA-256，仅提取 Core、Wpf 和 x64 Loader 到 `bin/`。离线重建可预置 `.cache/Microsoft.Web.WebView2.1.0.4370.26.nupkg`。
- 启动和验收均需已安装 WebView2 Runtime。缺失时可在联网机从微软下载 [Evergreen 独立安装程序](https://developer.microsoft.com/microsoft-edge/webview2/#download) 的 x64 版，带到目标机离线安装。构建脚本不安装运行时。

`-Test` 单独编译并运行 `Smoke.exe`。它复用 [OfflineHost.cs](OfflineHost.cs)，创建离屏静音窗口，在 `obj/` 下新建随机数据目录，只写入 [A1 合成样本](../../tests/fixtures/legacy-saves.json)。两次 WebView2 浏览器进程退出后清理该目录。测试失败或被中断时可能留有临时文件。`bin/`、`obj/`、`.cache/` 均由本目录的 [.gitignore](.gitignore) 排除。

## 正常启动

以下命令使用正式的独立目录 `%LOCALAPPDATA%\TrashVsGarbage\WebView2`。第一行打开游戏，第二行直达合订本。

```powershell
.\platform\windows\bin\TrashVsGarbage.exe
.\platform\windows\bin\TrashVsGarbage.exe --reports
```

两页共享固定的 [WebView2 本地映射](https://learn.microsoft.com/microsoft-edge/webview2/concepts/working-with-local-content) 源 `https://trash-vs-garbage.example`。可读同源的旧键，不会自动导入日常浏览器或旧离线网页包的档案。变更源或数据目录会改变可见存档。缺少任一入口、`dist/` 含符号链接或目录联接、WebView2 用户数据目录被覆盖时停止启动。

仅允许 `index.html`、`reports.html` 及其页内锚点作为主页面或子框架。宿主按[微软的 WebView2 安全建议](https://learn.microsoft.com/microsoft-edge/webview2/concepts/security)关闭宿主对象和网页消息，阻止外站请求、新窗口、外部协议、下载和外部拖入。只有在游戏主页由玩家主动点击且与前情提要内 36 个 HTTPS 地址完全一致的外链交给系统默认浏览器。其余弹窗仍会拦截。[生成脚本](intro-links.mjs)在编译时使用 Node 从正文提取并校验地址，改过链接要重建宿主。离线时仍可读全文并放大三张本地图。此限制针对网页内容，系统网络设置保持原状。

## 2026-12-15 实测

Windows 10 x64，系统版本 10.0.19044，.NET Framework 4.8.1，PowerShell 7.7.0，WebView2 Runtime 158.0.4370.61。宿主编译与 [C# 验收](Smoke.cs)、[页面断言](smoke.js) 通过。Windows PowerShell 5.1 的脚本执行受本机策略限制，未改策略。

| 验收 | 结果 |
| --- | --- |
| 双入口 | 合订本直接启动、游戏内打开 `reports.html#toc` 均成功。阅读脚本、图片和像素字体正常 |
| 空档、受损档 | 空档 8000 Token、0 局。截断 JSON 回退，越界星级按 3 星处理，保留 1 项有效收藏 |
| 旧档重载 | 读到 3210 Token、9 局、3/112 收藏，保留过关记录与末局，事件名完成迁移。由游戏扣 10 Token、保存声音关闭，刷新及重启浏览器进程后均从两个原键读到 3200 和关闭状态，归档内容版本为 3 |
| 内容限制 | 测试观察到远程资源由宿主返回 403，外部主页面与子框架被取消，弹窗被拦截 |
| 模拟断网 | 第二个进程通过 [DevTools 网络协议](https://chromedevtools.github.io/devtools-protocol/tot/Network/) 模拟离线并禁用缓存。两页均报告离线，逐个读取本次 `dist/` 的 86 个文件并比对字节数，打印机 MP3 解码成功 |

本轮只使用隔离配置。未在全新断网系统安装运行时，也未做可见窗口的输入、缩放、双窗性能、扬声器实听或安装包验收。另可使用网页入口或[离线网页包](../../tools/offline.py)。
