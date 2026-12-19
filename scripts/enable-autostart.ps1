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

$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$serviceExe = Join-Path $root "app\TodoPlatformService.exe"

foreach ($required in @($serviceExe)) {
    if (-not (Test-Path -LiteralPath $required)) {
        throw "Missing required file: $required"
    }
}

$sc = Join-Path $env:SystemRoot "System32\sc.exe"
$cmd = Join-Path $env:SystemRoot "System32\cmd.exe"
$query = & $sc query TodoPlatform 2>$null
if ($LASTEXITCODE -eq 0) {
    & $sc stop TodoPlatform 2>$null | Out-Null
    & $sc delete TodoPlatform
    if ($LASTEXITCODE -ne 0) {
        throw "Unable to remove the existing TodoPlatform service."
    }
}

$binPath = "`"$serviceExe`""
& $sc create TodoPlatform `
    binPath= $binPath `
    start= auto `
    obj= LocalSystem `
    DisplayName= "Todo Platform"
if ($LASTEXITCODE -ne 0) {
    throw "Unable to create the TodoPlatform Windows service."
}

& $sc description TodoPlatform "Todo Platform local production application"
& $sc failure TodoPlatform reset= 86400 actions= restart/5000/restart/10000/restart/30000
& $sc start TodoPlatform
if ($LASTEXITCODE -ne 0) {
    throw "The TodoPlatform service was created but could not start."
}

$oldShortcut = Join-Path $env:APPDATA `
    "Microsoft\Windows\Start Menu\Programs\Startup\TodoPlatform.lnk"
if (Test-Path -LiteralPath $oldShortcut) {
    Remove-Item -LiteralPath $oldShortcut -Force
}

foreach ($taskName in @("TodoPlatform-AutoStart", "TodoPlatform-AutoStop")) {
    & $cmd /d /c "schtasks.exe /Delete /TN $taskName /F >nul 2>&1"
}

Write-Host "[AUTOSTART] TodoPlatform Windows service is enabled and running."
