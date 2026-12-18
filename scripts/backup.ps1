$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$stopScript = Join-Path $root "stop.bat"
$backupRoot = Join-Path $root "backups"
$timestamp = Get-Date -Format "yyyyMMddTHHmmss"
$backupDir = Join-Path $backupRoot $timestamp
$suffix = 1

New-Item -ItemType Directory -Force -Path $backupRoot | Out-Null
while (Test-Path -LiteralPath $backupDir) {
    $backupDir = Join-Path $backupRoot "${timestamp}-${suffix}"
    $suffix++
}

& $stopScript
if ($LASTEXITCODE -ne 0) {
    throw "Todo Platform could not be stopped safely."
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
