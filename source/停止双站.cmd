@echo off
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\local-system.ps1" -Stop
if errorlevel 1 (
  echo Stop failed. Only identity-matched owned PIDs are eligible.
  pause
  exit /b 1
)
