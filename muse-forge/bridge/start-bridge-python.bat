@echo off
REM Muse Forge bridge (Python version) — double-click to run it (Windows).
REM Same job as start-bridge.bat, for PCs that have Python 3 instead of Node.js.
REM LAN ONLY — never expose it to the internet. Close the window when done.
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo.
  echo Python 3 is not installed yet. Either install it from
  echo https://www.python.org (tick "Add python.exe to PATH" during install),
  echo or install Node.js from https://nodejs.org and double-click
  echo start-bridge.bat instead.
  echo.
  pause
  exit /b 1
)
python forge-bridge.py
pause
