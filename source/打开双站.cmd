@echo off
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\local-system.ps1" -Open
if errorlevel 1 (
  echo Open failed. See the message above and runtime logs.
  pause
  exit /b 1
)
