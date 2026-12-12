@echo off
setlocal
cd /d "%~dp0"
set "PORT=5508"
where py >nul 2>nul
if not errorlevel 1 goto USE_PY
where python >nul 2>nul
if not errorlevel 1 goto USE_PYTHON
start "" "%~dp0index.html"
echo Python nao foi encontrado. Se os recursos nao carregarem, abra a pasta no VS Code e use Live Server.
pause
goto :eof
:USE_PY
start "Nocturne Local Server" /min cmd /k "cd /d ""%~dp0"" && py -m http.server %PORT%"
goto OPEN_SITE
:USE_PYTHON
start "Nocturne Local Server" /min cmd /k "cd /d ""%~dp0"" && python -m http.server %PORT%"
goto OPEN_SITE
:OPEN_SITE
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:%PORT%/index.html"
echo Nocturne aberto. Mantenha a janela do servidor minimizada enquanto usa o site.
