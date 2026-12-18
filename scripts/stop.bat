@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\scripts\stop.ps1"
exit /b %ERRORLEVEL%
