@echo off
title Regia Schermo
cd /d "%~dp0"
set "NODO=node"
if exist "node\node.exe" set "NODO=node\node.exe"
"%NODO%" --version >nul 2>nul || (
  echo Manca Node.js: ripeti i comandi di installazione scritti nel README.
  pause
  exit /b 1
)
"%NODO%" server.js --apri
pause
