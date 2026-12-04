@echo off
chcp 65001 >nul
cd /d "%~dp0"
where opencode >nul 2>nul
if errorlevel 1 (
 echo OpenCode no está instalado o no se encuentra en el PATH.
 echo Instálalo o abre una terminal con opencode disponible.
 pause
 exit /b 1
)
opencode
if errorlevel 1 echo OpenCode terminó con un error.
pause
