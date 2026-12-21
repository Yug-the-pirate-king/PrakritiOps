param(
    [switch]$NoFrontend
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Requirements = Join-Path $Root "backend\requirements.txt"
python -c "import fastapi, httpx, pydantic; from langgraph.checkpoint.sqlite import SqliteSaver"
if ($LASTEXITCODE -ne 0) {
    throw "Backend dependencies are missing. Install them with: python -m pip install -r `"$Requirements`""
}

$BackendCommand = "Set-Location -LiteralPath '$Root'; python -m uvicorn backend.main:app --reload --port 8000"
$Backend = Start-Process -FilePath "powershell" -ArgumentList @(
    "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $BackendCommand
) -WorkingDirectory $Root -PassThru

Write-Host "PrakritiOps backend starting at http://localhost:8000 (PID $($Backend.Id))."

$FrontendPackage = Join-Path $Root "frontend\package.json"
if (-not $NoFrontend -and (Test-Path $FrontendPackage)) {
    if (Get-Command "npm" -ErrorAction SilentlyContinue) {
        $FrontendDir = Join-Path $Root "frontend"
        $FrontendCommand = "Set-Location -LiteralPath '$FrontendDir'; npm run dev -- --host 0.0.0.0"
        $Frontend = Start-Process -FilePath "powershell" -ArgumentList @(
            "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $FrontendCommand
        ) -WorkingDirectory $FrontendDir -PassThru
        Write-Host "Frontend starting at http://localhost:5173 (PID $($Frontend.Id))."
    } else {
        Write-Warning "npm is not installed or is missing from PATH; started the backend only."
    }
} elseif (-not $NoFrontend) {
    Write-Warning "frontend/package.json does not exist yet; started the backend only."
}
