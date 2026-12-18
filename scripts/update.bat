@echo off
setlocal
if "%~1"=="" (
  echo [ERROR] Usage: update.bat ^<path-to-new-TodoPlatform-package^>
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\scripts\update.ps1" -PackagePath "%~1"
exit /b %ERRORLEVEL%
