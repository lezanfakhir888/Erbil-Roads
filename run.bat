@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 launch.py
) else (
  python launch.py
)
if errorlevel 1 (
  echo.
  echo Install Python 3.11 or newer from https://www.python.org/downloads/
  echo The first setup needs internet; later runs work offline.
  pause
)
