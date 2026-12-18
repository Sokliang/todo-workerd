$ErrorActionPreference = "Stop"

$shortcut = Join-Path $env:APPDATA `
    "Microsoft\Windows\Start Menu\Programs\Startup\TodoPlatform.lnk"

if (Test-Path -LiteralPath $shortcut) {
    Remove-Item -LiteralPath $shortcut -Force
    Write-Host "[AUTOSTART] Disabled."
} else {
    Write-Host "[AUTOSTART] Already disabled."
}
