#Requires -Version 5.1
param([switch]$Test)

$ErrorActionPreference = 'Stop'
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
if (!(Test-Path -LiteralPath $compiler)) {
    throw 'Windows x64 with .NET Framework 4.8 and its C# compiler is required.'
}

$version = '1.0.4370.26'
$sha256 = '1C0DACAC84B70109B3FD42F90C53A0BA942ABC3A87590D7A4E0CCD86E4A06CF4'
$cache = New-Item -ItemType Directory -Force -Path (Join-Path $PSScriptRoot '.cache')
$bin = New-Item -ItemType Directory -Force -Path (Join-Path $PSScriptRoot 'bin')
$package = Join-Path $cache.FullName "Microsoft.Web.WebView2.$version.nupkg"
if (!(Test-Path -LiteralPath $package)) {
    $url = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg"
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $package
}
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $package).Hash -ne $sha256) {
    throw "SDK checksum mismatch. Check $package before rebuilding."
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
$sdk = [IO.Compression.ZipFile]::OpenRead($package)
try {
    foreach ($entry in @('lib/net462/Microsoft.Web.WebView2.Core.dll',
                         'lib/net462/Microsoft.Web.WebView2.Wpf.dll',
                         'runtimes/win-x64/native/WebView2Loader.dll')) {
        $file = $sdk.GetEntry($entry)
        [IO.Compression.ZipFileExtensions]::ExtractToFile($file, (Join-Path $bin.FullName $file.Name), $true)
    }
} finally {
    $sdk.Dispose()
}

& node "$PSScriptRoot\intro-links.mjs"
if ($LASTEXITCODE) { throw 'Intro link validation failed.' }
$options = @('/nologo', '/platform:x64', '/optimize+', '/warnaserror+', '/codepage:65001',
             "/r:$framework\WPF\WindowsBase.dll",
             "/r:$framework\WPF\PresentationFramework.dll",
             "/r:$framework\WPF\PresentationCore.dll",
             "/r:$framework\System.Xaml.dll",
             "/r:$($bin.FullName)\Microsoft.Web.WebView2.Core.dll",
             "/r:$($bin.FullName)\Microsoft.Web.WebView2.Wpf.dll",
             "$PSScriptRoot\OfflineHost.cs", "$PSScriptRoot\obj\IntroLinks.cs")
& $compiler /target:winexe "/out:$($bin.FullName)\TrashVsGarbage.exe" @options "$PSScriptRoot\Program.cs"
if ($LASTEXITCODE) { throw 'Host compilation failed.' }
Write-Output "Built $($bin.FullName)\TrashVsGarbage.exe"

if ($Test) {
    $smoke = Join-Path $bin.FullName 'Smoke.exe'
    & $compiler /target:exe "/out:$smoke" @options "$PSScriptRoot\Smoke.cs"
    if ($LASTEXITCODE) { throw 'Test compilation failed.' }
    & $smoke
    if ($LASTEXITCODE) { throw "WebView2 smoke test failed ($LASTEXITCODE)." }
}
