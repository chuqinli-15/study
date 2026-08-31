@echo off
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\local-system.ps1" -Update
if errorlevel 1 (
  echo Update failed. The last successful version is still available.
  pause
  exit /b 1
)
echo Update complete.
pause
