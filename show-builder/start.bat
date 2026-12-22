@echo off
title modem show builder
cd /d "%~dp0.."
rem the port: 8090 (another one only for a test copy: set PORT first)
if "%PORT%"=="" set PORT=8090
rem A show builder that's still running keeps the port: the new one couldn't start and the
rem browser would open the OLD version (after a git pull, that looks like the update did
rem nothing). So close the old server first - an old-style one by its window (only on 8090: a
rem test copy on another port must leave the real builder alone), any by the port.
if "%PORT%"=="8090" taskkill /fi "WINDOWTITLE eq modem show builder - server*" /t /f >nul 2>&1
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":%PORT% .*LISTENING"') do taskkill /pid %%p /t /f >nul 2>&1
timeout /t 1 /nobreak >nul
rem desktop shortcuts that start the builder get the modem icon and start it without a window
rem (in the background, see make-shortcut.ps1)
start "" /b powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0make-shortcut.ps1" -FixOnly >nul 2>&1
rem The builder runs without a window of its own (Matej, 2026-12-22: "it appears as a separate
rem window, which is sort of annoying"). What it prints goes to show-builder\data\.cache\server.log;
rem the run before's is kept as server-previous.log.
if not exist "show-builder\data\.cache" mkdir "show-builder\data\.cache"
if exist "show-builder\data\.cache\server.log" move /y "show-builder\data\.cache\server.log" "show-builder\data\.cache\server-previous.log" >nul 2>&1
powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "Start-Process -FilePath $env:ComSpec -ArgumentList '/d /c node show-builder\server.js > show-builder\data\.cache\server.log 2>&1' -WindowStyle Hidden"
rem restarted from the page (Health / the yellow banner): no new browser tab, the page reloads itself
if /i "%~1"=="--restart" exit /b
timeout /t 2 /nobreak >nul
start "" http://localhost:%PORT%
