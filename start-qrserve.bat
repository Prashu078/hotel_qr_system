@echo off
rem QR-Serve launcher: starts the API server and the page server, then opens the admin page.
rem Put this file in the project root (the folder that contains client, server and database).
cd /d "%~dp0"

if not exist "server\.env" (
  echo.
  echo server\.env was not found.
  echo Copy server\.env.example to server\.env and fill in your MySQL password, laptop IP and admin key.
  echo.
  pause
  exit /b 1
)

if not exist "server\node_modules" (
  echo Installing server packages for the first time, please wait...
  pushd server
  call npm install
  popd
)

start "QR-Serve API (port 5000)" /d "%~dp0server" cmd /k node server.js
start "QR-Serve pages (port 5500)" /d "%~dp0." cmd /k npx --yes http-server . -p 5500 -c-1

timeout /t 6 >nul
start "" "http://localhost:5500/client/admin/index.html"
