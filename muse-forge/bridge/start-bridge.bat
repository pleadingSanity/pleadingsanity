@echo off
REM Muse Forge bridge — double-click to run it (Windows).
REM Serves the Forge app on your Wi-Fi and forwards printer calls to the AD5X.
REM LAN ONLY — never expose it to the internet. Close the window when done.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is not installed yet. Install it once (free):
  echo   1. Go to https://nodejs.org
  echo   2. Download the LTS version and install it (just keep clicking Next).
  echo   3. Double-click this file again.
  echo.
  echo If you have Python 3 instead, double-click start-bridge-python.bat.
  echo.
  pause
  exit /b 1
)
node forge-bridge.js
pause
