Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendPath = Join-Path $repoRoot 'backend'
$frontendPath = Join-Path $repoRoot 'frontend/app'

$backendArgs = @(
    '-NoExit',
    '-Command',
    "Set-Location '$backendPath'; uvicorn app.main:app --reload --port 8000 --app-dir ."
)

$frontendArgs = @(
    '-NoExit',
    '-Command',
    "Set-Location '$frontendPath'; npm run dev"
)

Start-Process powershell -ArgumentList $backendArgs | Out-Null
Start-Process powershell -ArgumentList $frontendArgs | Out-Null

Write-Host 'Backend started on http://127.0.0.1:8000'
Write-Host 'Frontend starting on http://127.0.0.1:5173'
Write-Host 'Close the spawned PowerShell windows to stop both services.'