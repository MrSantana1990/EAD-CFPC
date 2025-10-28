param(
  [switch]$SkipSeed
)

$ErrorActionPreference = "Stop"

function Invoke-Npm {
  param(
    [string]$Command
  )

  Write-Host ">> $Command" -ForegroundColor Cyan
  npm run $Command
  if ($LASTEXITCODE -ne 0) {
    throw "Command 'npm run $Command' failed with exit code $LASTEXITCODE."
  }
}

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $repoRoot

if (-not $SkipSeed) {
  Invoke-Npm "seed:db"
} else {
  Write-Host ">> Pulando seed (opção -SkipSeed habilitada)" -ForegroundColor Yellow
}

$apiWindow = Start-Process powershell -ArgumentList "-NoLogo", "-NoExit", "-Command", "cd `"$repoRoot`"; npm run dev:api" -PassThru
$webWindow = Start-Process powershell -ArgumentList "-NoLogo", "-NoExit", "-Command", "cd `"$repoRoot`"; npm run dev:web -- --host 0.0.0.0" -PassThru

Write-Host ""
Write-Host "Dev environment starting..." -ForegroundColor Green
Write-Host "API window PID: $($apiWindow.Id)"
Write-Host "WEB window PID: $($webWindow.Id)"
Write-Host ""
Write-Host "Use Stop-Process -Id <PID> to stop individual windows, or close them manually."
