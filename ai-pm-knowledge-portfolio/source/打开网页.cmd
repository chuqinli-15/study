@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "SITE_TARGET=%~1"
if "%SITE_TARGET%"=="" set "SITE_TARGET=local"
node scripts\build.mjs || goto :fail
node scripts\final-check.mjs || goto :fail
node scripts\serve.mjs --target %SITE_TARGET% --port 4173 --open
goto :eof
:fail
echo.
echo 同步或验证失败；上一次成功站点仍然保留。请查看上方错误信息。
pause
exit /b 1
