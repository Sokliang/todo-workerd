$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$pidFile = Join-Path $root "data\workerd.pid"
$envFile = Join-Path $root "config\production.env"
$runtime = Join-Path $root "app\workerd.exe"
$config = Join-Path $root "config\wrangler.production.jsonc"
$dataDir = Join-Path $root "data\workerd"
$logDir = Join-Path $root "logs"

function Read-EnvironmentFile([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) {
        throw "Missing customer environment file: $Path"
    }

    foreach ($line in Get-Content -LiteralPath $Path) {
        $text = $line.Trim()
        if ($text.Length -eq 0 -or $text.StartsWith("#")) {
            continue
        }

        $separator = $text.IndexOf("=")
        if ($separator -lt 1) {
            throw "Invalid environment entry: $line"
        }

        $name = $text.Substring(0, $separator).Trim()
        $value = $text.Substring($separator + 1).Trim()
        Set-Item -Path "Env:$name" -Value $value
    }
}

function Test-RunningProcess([int]$ProcessId) {
    try {
        $process = Get-Process -Id $ProcessId -ErrorAction Stop
        return -not $process.HasExited
    } catch {
        return $false
    }
}

if (Test-Path -LiteralPath $pidFile) {
    $existingId = (Get-Content -LiteralPath $pidFile -Raw).Trim()
    if ($existingId -match '^\d+$' -and (Test-RunningProcess ([int]$existingId))) {
        Write-Host "[START] Todo Platform is already running (PID $existingId)."
        exit 0
    }
    Remove-Item -LiteralPath $pidFile -Force
}

foreach ($required in @($runtime, $config)) {
    if (-not (Test-Path -LiteralPath $required)) {
        throw "Missing production file: $required"
    }
}

Read-EnvironmentFile $envFile
$hostName = if ($env:TODO_PLATFORM_HOST) { $env:TODO_PLATFORM_HOST } else { "127.0.0.1" }
$port = if ($env:TODO_PLATFORM_PORT) { $env:TODO_PLATFORM_PORT } else { "8787" }

New-Item -ItemType Directory -Force -Path $dataDir, $logDir | Out-Null

$argumentList = 'serve "{0}" --experimental --data-dir "{1}" --socket-addr "http={2}:{3}"' -f `
    $config,
    $dataDir,
    $hostName,
    $port

$process = Start-Process `
    -FilePath $runtime `
    -ArgumentList $argumentList `
    -WorkingDirectory $root `
    -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $logDir "workerd.log") `
    -RedirectStandardError (Join-Path $logDir "workerd-error.log") `
    -PassThru

Set-Content -LiteralPath $pidFile -Value $process.Id

$healthUrl = "http://$hostName`:$port/api/health"
$deadline = (Get-Date).AddSeconds(20)

while ((Get-Date) -lt $deadline) {
    if ($process.HasExited) {
        Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
        throw "Workerd exited during startup. Check $logDir\workerd-error.log"
    }

    try {
        $response = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 2
        if ($response.StatusCode -eq 200) {
            Write-Host "[START] Todo Platform is running (PID $($process.Id))."
            exit 0
        }
    } catch {
        Start-Sleep -Milliseconds 250
    }
}

Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
throw "Todo Platform did not become healthy. Check $logDir\workerd-error.log"
