@echo off
chcp 65001 >nul
rem 兼容旧入口：行为与“打开双站.cmd”一致，不在打开前全量构建。
call "%~dp0打开双站.cmd"
exit /b %errorlevel%
