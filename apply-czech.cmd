@echo off
setlocal
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install the Node.js version required by package.json.
  exit /b 1
)
node "%~dp0scripts\apply-czech.mjs" %*
exit /b %errorlevel%
