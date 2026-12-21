@echo off
chcp 65001 >nul
title Integrity - nueva contrasena del panel
cd /d "%~dp0"
node nueva-contrasena-panel.mjs
echo.
pause
