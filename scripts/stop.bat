@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\scripts\stop.ps1" > "%~dp0logs\stop.log" 2>&1
exit /b %ERRORLEVEL%
