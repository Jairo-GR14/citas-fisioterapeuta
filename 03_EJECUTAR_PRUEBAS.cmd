@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 scripts\verificar.py
) else (
  python scripts\verificar.py
)
if errorlevel 1 echo Fallaron algunas verificaciones.
pause
