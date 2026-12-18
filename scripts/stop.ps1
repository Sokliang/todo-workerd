$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$pidFile = Join-Path $root "data\workerd.pid"

if (-not (Test-Path -LiteralPath $pidFile)) {
    Write-Host "[STOP] Todo Platform is not running."
    exit 0
}

$processId = (Get-Content -LiteralPath $pidFile -Raw).Trim()
if ($processId -notmatch '^\d+$') {
    Remove-Item -LiteralPath $pidFile -Force
    throw "Invalid PID file: $pidFile"
}

try {
    $process = Get-Process -Id ([int]$processId) -ErrorAction Stop
} catch {
    Remove-Item -LiteralPath $pidFile -Force
    Write-Host "[STOP] Todo Platform is not running."
    exit 0
}

Add-Type @"
using System;
using System.Runtime.InteropServices;

public static class ConsoleControl {
    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool FreeConsole();

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool AttachConsole(uint processId);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool GenerateConsoleCtrlEvent(uint ctrlEvent, uint processGroupId);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool SetConsoleCtrlHandler(IntPtr handler, bool add);
}
"@

$signaled = $false
try {
    [ConsoleControl]::FreeConsole() | Out-Null
    [ConsoleControl]::SetConsoleCtrlHandler([IntPtr]::Zero, $true) | Out-Null
    if ([ConsoleControl]::AttachConsole([uint32]$processId)) {
        $signaled = [ConsoleControl]::GenerateConsoleCtrlEvent(1, [uint32]$processId)
        [ConsoleControl]::FreeConsole() | Out-Null
    }
} catch {
    $signaled = $false
}

if (-not $signaled) {
    Stop-Process -Id ([int]$processId)
}

$process.WaitForExit(10000)
if (-not $process.HasExited) {
    Stop-Process -Id ([int]$processId)
    $process.WaitForExit(5000)
}

Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
Write-Host "[STOP] Todo Platform stopped."
