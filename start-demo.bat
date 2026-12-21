@echo off
setlocal

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

echo ==================================================
echo   Starting PrakritiOps (Backend + Frontend PWA)
echo ==================================================
echo.

if not exist "%ROOT%\frontend\node_modules" (
    echo Installing frontend dependencies...
    pushd "%ROOT%\frontend"
    call npm install
    popd
)

echo Launching FastAPI backend on http://localhost:8000 ...
start "PrakritiOps Backend (8000)" cmd /k "cd /d "%ROOT%" && python -m uvicorn backend.main:app --reload --port 8000"

echo Launching Vite PWA frontend on http://localhost:5173 ...
start "PrakritiOps Frontend (5173)" cmd /k "cd /d "%ROOT%\frontend" && npm run dev -- --host 0.0.0.0"

echo.
echo Waiting for servers to initialize...
timeout /t 3 /nobreak >nul

echo Opening Coordinator Console in default browser...
start "" "http://localhost:5173/coordinator"

echo.
echo Ready:
echo   Coordinator Console : http://localhost:5173/coordinator
echo   Citizen Offline PWA : http://localhost:5173/citizen
echo   Backend Health      : http://localhost:8000/health
echo.
pause
