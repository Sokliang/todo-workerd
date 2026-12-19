$ErrorActionPreference = "Stop"

$principal = [Security.Principal.WindowsPrincipal] `
    [Security.Principal.WindowsIdentity]::GetCurrent()
$isAdministrator = $principal.IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator
)

if (-not $isAdministrator) {
    $arguments = '-NoProfile -ExecutionPolicy Bypass -File "{0}"' -f $PSCommandPath
    $process = Start-Process `
        -FilePath "powershell.exe" `
        -ArgumentList $arguments `
        -Verb RunAs `
        -PassThru `
        -Wait
    exit $process.ExitCode
}

try {
    $sc = Join-Path $env:SystemRoot "System32\sc.exe"
    $cmd = Join-Path $env:SystemRoot "System32\cmd.exe"
    & $cmd /d /c "sc.exe query TodoPlatform >nul 2>&1"
    if ($LASTEXITCODE -eq 0) {
        & $sc stop TodoPlatform 2>$null | Out-Null
        & $sc delete TodoPlatform
        if ($LASTEXITCODE -ne 0) {
            throw "Unable to remove the TodoPlatform Windows service."
        }
        Write-Host "[AUTOSTART] Removed TodoPlatform Windows service."
    } else {
        Write-Host "[AUTOSTART] TodoPlatform Windows service was already absent."
    }

    foreach ($taskName in @("TodoPlatform-AutoStart", "TodoPlatform-AutoStop")) {
        & $cmd /d /c "schtasks.exe /Delete /TN $taskName /F >nul 2>&1"
    }

    $oldShortcut = Join-Path $env:APPDATA `
        "Microsoft\Windows\Start Menu\Programs\Startup\TodoPlatform.lnk"
    if (Test-Path -LiteralPath $oldShortcut) {
        Remove-Item -LiteralPath $oldShortcut -Force
    }
} catch {
    $debugFile = Join-Path $env:ProgramData "TodoPlatform\disable-error.log"
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $debugFile) |
        Out-Null
    Set-Content -LiteralPath $debugFile -Value $_.ToString()
    exit 1
}

Write-Host "[AUTOSTART] Disabled."
exit 0
