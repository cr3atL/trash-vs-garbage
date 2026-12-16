using System;
using System.Diagnostics;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

internal static class OfflineHost
{
    private const string Host = "trash-vs-garbage.example";
    private const string Origin = "https://" + Host;
    // In the portable ZIP the executable sits beside dist. In a checkout it
    // runs from platform/windows/bin and uses the repository build.
    private static readonly string AppDir = AppDomain.CurrentDomain.BaseDirectory;
    internal static readonly string Root = Directory.Exists(Path.Combine(AppDir, "dist"))
        ? AppDir : Path.GetFullPath(Path.Combine(AppDir, @"..\..\.."));

    internal static string Entry(string[] args)
    {
        if (args.Length == 0) return Origin + "/index.html";
        if (args.Length == 1 && args[0] == "--reports") return Origin + "/reports.html";
        throw new ArgumentException("用法  TrashVsGarbage.exe [--reports]");
    }

    private static bool IsLocal(Uri uri)
    {
        return uri.Scheme == Uri.UriSchemeHttps && uri.Host == Host &&
               uri.IsDefaultPort && uri.UserInfo.Length == 0;
    }

    internal static bool IsPage(string address)
    {
        Uri uri;
        return Uri.TryCreate(address, UriKind.Absolute, out uri) && IsLocal(uri) &&
               (uri.AbsolutePath == "/index.html" || uri.AbsolutePath == "/reports.html");
    }

    private static void CheckContent(string path)
    {
        var attributes = File.GetAttributes(path);
        if ((attributes & FileAttributes.ReparsePoint) != 0)
            throw new IOException("dist 不支持符号链接或目录联接。" + path);
        if ((attributes & FileAttributes.Directory) != 0)
            foreach (string child in Directory.EnumerateFileSystemEntries(path)) CheckContent(child);
    }

    internal static async Task<CoreWebView2> Initialize(WebView2 view, string dataFolder)
    {
        string dist = Path.Combine(Root, "dist");
        foreach (string page in new[] { "index.html", "reports.html" })
            if (!File.Exists(Path.Combine(dist, page)))
                throw new FileNotFoundException("缺少 dist/" + page + "，请先在项目根目录运行 npm run build。");
        CheckContent(dist);

        if (!string.IsNullOrEmpty(Environment.GetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER")))
            throw new InvalidOperationException("检测到 WebView2 用户数据目录覆盖，已停止启动。");

        var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: dataFolder);
        if (!string.Equals(environment.UserDataFolder.TrimEnd('\\'), dataFolder, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("WebView2 未使用指定的独立数据目录。");

        view.AllowExternalDrop = false;
        await view.EnsureCoreWebView2Async(environment);
        var core = view.CoreWebView2;
        core.Settings.AreHostObjectsAllowed = false;
        core.Settings.IsWebMessageEnabled = false;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.AreBrowserAcceleratorKeysEnabled = false;
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.IsStatusBarEnabled = false;

        core.SetVirtualHostNameToFolderMapping(Host, dist, CoreWebView2HostResourceAccessKind.Deny);
        core.NavigationStarting += (s, e) => e.Cancel = !IsPage(e.Uri);
        core.FrameNavigationStarting += (s, e) => e.Cancel = !IsPage(e.Uri);
        core.NewWindowRequested += (s, e) =>
        {
            e.Handled = true;
            if (!e.IsUserInitiated || core.Source != Origin + "/index.html") return;
            string page = Array.Find(IntroLinks.Pages, url => url == e.Uri);
            if (page == null) return;
            try
            {
                Process.Start(new ProcessStartInfo(page) { UseShellExecute = true });
            }
            catch (System.ComponentModel.Win32Exception)
            {
                System.Windows.MessageBox.Show("无法打开系统浏览器。\n" + page, "前情提要");
            }
        };
        core.LaunchingExternalUriScheme += (s, e) => e.Cancel = true;
        core.DownloadStarting += (s, e) => e.Cancel = true;
        core.PermissionRequested += (s, e) => e.State = CoreWebView2PermissionState.Deny;

        core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All,
            CoreWebView2WebResourceRequestSourceKinds.All);
        core.WebResourceRequested += (s, e) =>
        {
            Uri uri;
            if (e.Request.Method != "GET" || !Uri.TryCreate(e.Request.Uri, UriKind.Absolute, out uri) || !IsLocal(uri))
                e.Response = environment.CreateWebResourceResponse(null, 403, "Forbidden", "");
        };
        return core;
    }

    // Wait only for the requested page. A later rejected link must not close the game.
    internal static async Task Load(CoreWebView2 core, string page)
    {
        string expected = page ?? core.Source;
        if (!IsPage(expected)) throw new ArgumentException("只允许打开应用内页面。");
        var done = new TaskCompletionSource<CoreWebView2NavigationCompletedEventArgs>(
            TaskCreationOptions.RunContinuationsAsynchronously);
        EventHandler<CoreWebView2NavigationCompletedEventArgs> handler = (s, e) => done.TrySetResult(e);
        core.NavigationCompleted += handler;
        try
        {
            if (page == null) core.Reload();
            else core.Navigate(page);
            var result = await done.Task;
            if (!result.IsSuccess || core.Source != expected)
                throw new IOException("本地页面加载失败。" + expected + " (" + result.WebErrorStatus + ")");
        }
        finally
        {
            core.NavigationCompleted -= handler;
        }
    }
}
