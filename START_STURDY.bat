@echo off
title SturdyBuddy - local
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed or not on PATH.
  echo   Get it from https://nodejs.org  then run this file again.
  echo.
  pause
  exit /b 1
)

echo.
echo   Starting SturdyBuddy...
echo.
start "" http://localhost:3000/
node dev-server.js

echo.
echo   Server stopped. Press any key to close.
pause >nul
