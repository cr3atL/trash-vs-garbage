using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

// Compiled separately. No script injection, test switch or fixture data in the game executable.
internal static class Smoke
{
    private static readonly string Game = OfflineHost.Entry(new string[0]);
    private static readonly string Reports = OfflineHost.Entry(new[] { "--reports" });
    private static readonly string Scratch = Path.Combine(OfflineHost.Root, @"platform\windows\obj");
    private static readonly string Profile = Path.GetFullPath(Path.Combine(Scratch, Guid.NewGuid().ToString("N")));

    [STAThread]
    private static int Main()
    {
        var app = new Application();
        var window = new Window { ShowInTaskbar = false, ShowActivated = false, Left = -32000,
                                  Top = -32000, Width = 1280, Height = 720 };
        window.Loaded += async (s, e) =>
        {
            try
            {
                var run = Run(window);
                if (await Task.WhenAny(run, Task.Delay(60000)) != run)
                    throw new TimeoutException("WebView2 test timed out.");
                await run;
                Console.WriteLine("PASS: Windows offline host");
                app.Shutdown(0);
            }
            catch (Exception error)
            {
                Console.Error.WriteLine(error);
                app.Shutdown(1);
            }
        };
        return app.Run(window);
    }

    private static async Task Run(Window window)
    {
        foreach (string url in new[] { "http://trash-vs-garbage.example/index.html",
            "https://trash-vs-garbage.example:8443/index.html", "https://user@trash-vs-garbage.example/index.html",
            "https://trash-vs-garbage.example.invalid/index.html", Game + ".bak", "file:///index.html" })
            if (OfflineHost.IsPage(url)) throw new Exception("Allowed " + url);

        if (Path.GetDirectoryName(Profile) != Scratch || Directory.Exists(Profile))
            throw new IOException("Expected a new test profile inside platform/windows/obj.");
        Directory.CreateDirectory(Profile);
        await Session(window, FirstRun);
        await Session(window, async core =>
        {
            await core.CallDevToolsProtocolMethodAsync("Network.enable", "{}");
            await core.CallDevToolsProtocolMethodAsync("Network.setCacheDisabled", @"{""cacheDisabled"":true}");
            await core.CallDevToolsProtocolMethodAsync("Network.emulateNetworkConditionsByRule",
                @"{""offline"":true,""matchedNetworkConditions"":[]}");
            await core.CallDevToolsProtocolMethodAsync("Network.overrideNetworkState",
                @"{""offline"":true,""latency"":0,""downloadThroughput"":-1,""uploadThroughput"":-1}");
            await OfflineHost.Load(core, Reports);
            await Test(core, "offline reports");
            await OfflineHost.Load(core, Game);
            await Test(core, "restart");
        });
        // Only this run's randomly named directory, after both browser processes have exited.
        Directory.Delete(Profile, true);
    }

    private static async Task Session(Window window, Func<CoreWebView2, Task> test)
    {
        var exited = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        using (var view = new WebView2())
        {
            window.Content = view;
            var core = await OfflineHost.Initialize(view, Profile);
            core.Environment.BrowserProcessExited += (s, e) => exited.TrySetResult(true);
            core.IsMuted = true;
            Console.WriteLine("WebView2 " + core.Environment.BrowserVersionString);
            await test(core);
            window.Content = null;
        }
        await exited.Task;
    }

    private static async Task FirstRun(CoreWebView2 core)
    {
        bool denied = false;
        core.WebResourceRequested += (s, e) =>
        {
            if (e.Request.Uri == "https://blocked.invalid/asset")
                denied = e.Response != null && e.Response.StatusCode == 403;
        };
        await OfflineHost.Load(core, Reports);
        await Test(core, "reports");
        await OfflineHost.Load(core, Game);
        await Test(core, "clean");
        await OfflineHost.Load(core, null);
        await Test(core, "damaged");
        await OfflineHost.Load(core, null);
        await Test(core, "legacy");
        await OfflineHost.Load(core, null);
        await Test(core, "reload");
        if (!denied) throw new Exception("Expected the host to return 403 for a remote resource");
        Console.WriteLine("PASS: remote resource rejected by host");

        var popup = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        var external = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        var frame = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        core.NewWindowRequested += (s, e) => popup.TrySetResult(e.Handled);
        core.FrameNavigationStarting += (s, e) => frame.TrySetResult(e.Cancel);
        core.NavigationStarting += (s, e) => external.TrySetResult(e.Cancel);
        const string blocked = "https://blocked.invalid/index.html";
        await core.ExecuteScriptAsync("window.open('" + blocked + "'); document.querySelector('#book').src='" + blocked + "'");
        if (!await popup.Task || !await frame.Task) throw new Exception("Unexpected popup or frame");
        core.Navigate(blocked);
        if (!await external.Task) throw new Exception("Unexpected external navigation");
        Console.WriteLine("PASS: blocked popup, frame and navigation");
    }

    private static async Task Test(CoreWebView2 core, string step)
    {
        if (!OfflineHost.IsPage(core.Source)) throw new Exception("Unexpected origin");
        var json = new JavaScriptSerializer();
        string dist = Path.Combine(OfflineHost.Root, "dist");
        var files = step != "restart" ? null : Directory.GetFiles(dist, "*", SearchOption.AllDirectories).ToDictionary(
            f => f.Substring(dist.Length + 1).Replace('\\', '/'), f => new FileInfo(f).Length);
        string fixtures = File.ReadAllText(Path.Combine(OfflineHost.Root, @"tests\fixtures\legacy-saves.json"));
        string tests = File.ReadAllText(Path.Combine(OfflineHost.Root, @"platform\windows\smoke.js"));
        await core.ExecuteScriptAsync("(" + tests + ")(" + json.Serialize(step) + "," +
            json.Serialize(json.DeserializeObject(fixtures)) + "," + json.Serialize(files) +
            ").then(value => window.smoke = value, error => window.smoke = String(error))");
        string result;
        do
        {
            await Task.Delay(50);
            result = await core.ExecuteScriptAsync("window.smoke");
        } while (result == "null");
        if (result != "true") throw new Exception(step + ": " + result);
        Console.WriteLine("PASS: " + step + (files == null ? "" : " offline (" + files.Count + " files)"));
    }
}
