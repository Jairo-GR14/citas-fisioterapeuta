@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Iniciando JGR APP - Fisio-Citas...
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 scripts\iniciar.py
) else (
  python scripts\iniciar.py
)
if errorlevel 1 (
 echo.
 echo Hubo un error. Revisa el mensaje anterior.
)
echo.
pause
