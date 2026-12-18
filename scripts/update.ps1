param(
    [Parameter(Mandatory = $true)]
    [string]$PackagePath
)

$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$package = Resolve-Path $PackagePath
$newApp = Join-Path $package "app"
$newVersionFile = Join-Path $package "version.json"
$backupScript = Join-Path $root "backup.bat"
$startScript = Join-Path $root "start.bat"

foreach ($required in @($newApp, $newVersionFile)) {
    if (-not (Test-Path -LiteralPath $required)) {
        throw "Invalid update package: missing $required"
    }
}

& $backupScript
if ($LASTEXITCODE -ne 0) {
    throw "Pre-update backup failed."
}

$installedVersion = (Get-Content -LiteralPath (Join-Path $root "version.json") -Raw |
    ConvertFrom-Json).version
$newVersion = (Get-Content -LiteralPath $newVersionFile -Raw |
    ConvertFrom-Json).version
$previousDir = Join-Path $root "previous-app\$installedVersion"

if (Test-Path -LiteralPath $previousDir) {
    throw "Previous application folder already exists: $previousDir"
}

New-Item -ItemType Directory -Force -Path (Split-Path -Parent $previousDir) |
    Out-Null
Copy-Item -LiteralPath (Join-Path $root "app") `
    -Destination $previousDir `
    -Recurse `
    -Force

$temporaryApp = Join-Path $root "app.previous"
if (Test-Path -LiteralPath $temporaryApp) {
    throw "Temporary application folder already exists: $temporaryApp"
}

Move-Item -LiteralPath (Join-Path $root "app") -Destination $temporaryApp
try {
    Copy-Item -LiteralPath $newApp `
        -Destination (Join-Path $root "app") `
        -Recurse `
        -Force
} catch {
    Move-Item -LiteralPath $temporaryApp -Destination (Join-Path $root "app")
    throw
}

Remove-Item -LiteralPath $temporaryApp -Recurse -Force

foreach ($name in @(
    "start.bat",
    "stop.bat",
    "backup.bat",
    "update.bat",
    "enable-autostart.bat",
    "disable-autostart.bat"
)) {
    $source = Join-Path $package $name
    if (Test-Path -LiteralPath $source) {
        Copy-Item -LiteralPath $source -Destination (Join-Path $root $name) -Force
    }
}

Copy-Item -LiteralPath $newVersionFile -Destination (Join-Path $root "version.json") -Force

& $startScript
if ($LASTEXITCODE -ne 0) {
    Write-Host "[UPDATE] New application version $newVersion did not start."
    Write-Host "[UPDATE] Previous application is at $previousDir."
    Write-Host "[UPDATE] Database restoration is required only if the migration cannot be reversed."
    exit 1
}

Write-Host "[UPDATE] Installed version $newVersion."
