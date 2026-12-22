@echo off
chcp 65001 >nul
title Integrity - cambiar dominio
cd /d "%~dp0"
node cambiar-dominio.mjs
echo.
pause
