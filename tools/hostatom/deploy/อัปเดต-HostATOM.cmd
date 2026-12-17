@echo off
chcp 65001 >nul
title Update Host ATOM
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy-hostatom.ps1" %*
echo.
pause
