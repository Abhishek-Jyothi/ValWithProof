@echo off
REM ValWithProof - start the whole product.
REM Double-click this file, or run it from a terminal.

cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not on PATH. Install Node 20 or newer from https://nodejs.org
  echo.
  pause
  exit /b 1
)

if not exist "features\apis\node_modules" (
  echo.
  echo   First run - installing dependencies for the four features.
  echo   This happens once and takes a few minutes.
  echo.
  node scripts\setup.js
)

echo.
echo   Starting ValWithProof on http://localhost:8080
echo   Press Ctrl+C to stop everything.
echo.

start "" http://localhost:8080
node gateway\server.js

pause
