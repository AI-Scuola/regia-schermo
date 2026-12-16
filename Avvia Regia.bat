@echo off
title Regia Schermo
cd /d "%~dp0"
where node >nul 2>nul || (
  echo Serve Node.js: scaricalo da https://nodejs.org e riprova.
  pause
  exit /b 1
)
if not exist node_modules call npm install --omit=dev
node server.js --apri
pause
