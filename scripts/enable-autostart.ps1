$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$startup = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Startup"
$shortcut = Join-Path $startup "TodoPlatform.lnk"

New-Item -ItemType Directory -Force -Path $startup | Out-Null
$shell = New-Object -ComObject WScript.Shell
$link = $shell.CreateShortcut($shortcut)
$link.TargetPath = Join-Path $root "start.bat"
$link.WorkingDirectory = $root
$link.WindowStyle = 7
$link.Description = "Start Todo Platform"
$link.Save()

Write-Host "[AUTOSTART] Enabled via $shortcut"
