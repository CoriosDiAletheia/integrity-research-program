@echo off
chcp 65001 >nul
title Integrity - publicar servidor
cd /d "%~dp0"
node publicar.mjs
echo.
pause
