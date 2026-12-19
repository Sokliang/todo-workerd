$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$stopScript = Join-Path $root "stop.bat"
$sc = Join-Path $env:SystemRoot "System32\sc.exe"
$backupRoot = Join-Path $root "backups"
$timestamp = Get-Date -Format "yyyyMMddTHHmmss"
$backupDir = Join-Path $backupRoot $timestamp
$suffix = 1

New-Item -ItemType Directory -Force -Path $backupRoot | Out-Null
while (Test-Path -LiteralPath $backupDir) {
    $backupDir = Join-Path $backupRoot "${timestamp}-${suffix}"
    $suffix++
}

$serviceState = & $sc query TodoPlatform 2>$null
if ($LASTEXITCODE -eq 0) {
    if ($serviceState -match "STATE\s+: 4") {
        $arguments = '-NoProfile -ExecutionPolicy Bypass -Command "sc.exe stop TodoPlatform"'
        $process = Start-Process `
            -FilePath "powershell.exe" `
            -ArgumentList $arguments `
            -Verb RunAs `
            -PassThru `
            -Wait
        if ($process.ExitCode -ne 0) {
            throw "Todo Platform Windows service could not be stopped."
        }
    }
} else {
    & $stopScript
    if ($LASTEXITCODE -ne 0) {
        throw "Todo Platform could not be stopped safely."
    }
}

New-Item -ItemType Directory -Force -Path $backupDir | Out-Null

Copy-Item -LiteralPath (Join-Path $root "data") `
    -Destination $backupDir `
    -Recurse `
    -Force
Copy-Item -LiteralPath (Join-Path $root "config") `
    -Destination $backupDir `
    -Recurse `
    -Force
Copy-Item -LiteralPath (Join-Path $root "version.json") `
    -Destination $backupDir `
    -Force

$version = Get-Content -LiteralPath (Join-Path $root "version.json") -Raw |
    ConvertFrom-Json

$metadata = @{
    createdAt = (Get-Date).ToUniversalTime().ToString("o")
    sourceVersion = $version.version
    appStopped = $true
}

$metadata | ConvertTo-Json -Depth 3 |
    Set-Content -LiteralPath (Join-Path $backupDir "backup.json")

Write-Host "[BACKUP] Created $backupDir"
