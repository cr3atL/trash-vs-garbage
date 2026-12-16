using System;
using System.IO;
using System.Windows;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

internal static class Program
{
    private const string Title = "TRASH vs GARBAGE";

    [STAThread]
    private static int Main(string[] args)
    {
        var app = new Application();
        using (var view = new WebView2())
        {
            var window = new Window { Title = Title, Content = view, Width = 1280, Height = 720 };
            window.Loaded += async (s, e) =>
            {
                try
                {
                    string url = OfflineHost.Entry(args);
                    string profile = Path.Combine(Environment.GetFolderPath(
                        Environment.SpecialFolder.LocalApplicationData), "TrashVsGarbage", "WebView2");
                    var core = await OfflineHost.Initialize(view, profile);
                    await OfflineHost.Load(core, url);
                }
                catch (WebView2RuntimeNotFoundException)
                {
                    Fail(app, "未找到 Microsoft Edge WebView2 运行时。请使用 x64 离线安装程序安装后重试。");
                }
                catch (Exception ex)
                {
                    Fail(app, ex.Message);
                }
            };
            return app.Run(window);
        }
    }

    private static void Fail(Application app, string message)
    {
        MessageBox.Show(message, Title, MessageBoxButton.OK, MessageBoxImage.Error);
        app.Shutdown(1);
    }
}
