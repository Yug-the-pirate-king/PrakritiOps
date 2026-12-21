@echo off
setlocal EnableDelayedExpansion

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

set "LAN_IP=localhost"
for /f "usebackq delims=" %%i in (`python -c "import socket; s=socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.connect(('8.8.8.8', 80)); print(s.getsockname()[0]); s.close()" 2^>nul`) do (
    if not "%%i"=="" set "LAN_IP=%%i"
)

echo ==================================================
echo   Starting PrakritiOps (Local + LAN Mode)
echo ==================================================
echo.

if not exist "%ROOT%\frontend\node_modules" (
    echo Installing frontend dependencies...
    pushd "%ROOT%\frontend"
    call npm install
    popd
)

echo Launching FastAPI backend on 0.0.0.0:8000 ...
start "PrakritiOps Backend (8000)" cmd /k "cd /d "%ROOT%" && python -m uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000"

echo Launching Vite PWA frontend on 0.0.0.0:5173 ...
start "PrakritiOps Frontend (5173)" cmd /k "cd /d "%ROOT%\frontend" && npm run dev -- --host 0.0.0.0 --port 5173"

echo.
echo Waiting for servers to initialize...
timeout /t 3 /nobreak >nul

echo Opening PrakritiOps overview in default browser...
start "" "http://localhost:5173/"

echo.
echo Local URLs:
echo   Start Here (Overview): http://localhost:5173/
echo   Coordinator Console  : http://localhost:5173/coordinator
echo   Citizen Offline PWA  : http://localhost:5173/citizen
echo   Backend Health       : http://localhost:8000/health
echo.
echo LAN URLs (for other computers / phones on the same Wi-Fi):
echo   Start Here (Overview): http://%LAN_IP%:5173/
echo   Coordinator Console  : http://%LAN_IP%:5173/coordinator
echo   Citizen Offline PWA  : http://%LAN_IP%:5173/citizen
echo.
echo Note: Allow port 5173 in Windows Defender Firewall if LAN devices cannot connect.
echo.
pause
