@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\scripts\backup.ps1"
exit /b %ERRORLEVEL%
