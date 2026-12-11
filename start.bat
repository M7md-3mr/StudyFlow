@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
for %%F in ("%~dp0dist\StudyFlow-Portable-*.exe") do (
  start "" "%%~fF"
  exit /b 0
)
if exist "%~dp0node_modules\electron\dist\electron.exe" (
  start "" "%~dp0node_modules\electron\dist\electron.exe" .
) else (
  echo StudyFlow executable not found. Run "npm install" and "npm start".
  pause
)
