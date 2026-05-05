Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Push-Location $PSScriptRoot
try {
    uvicorn app.main:app --reload --port 8000 --app-dir .
}
finally {
    Pop-Location
}