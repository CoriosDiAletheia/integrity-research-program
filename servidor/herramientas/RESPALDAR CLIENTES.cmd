@echo off
chcp 65001 >nul
title Integrity - respaldo de clientes
cd /d "%~dp0"
node respaldar.mjs
echo.
pause
