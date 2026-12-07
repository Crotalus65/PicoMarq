@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22 or newer first. & exit /b 1)
where tar.exe >nul 2>&1 || (echo Windows tar.exe is required. & exit /b 1)
call npm ci || exit /b 1
call npm run build || exit /b 1
call npm test || exit /b 1
node scripts/package-windows.cjs || exit /b 1
echo Portable candidate: release\PicoMarQ-Windows-x64-1.7.1.zip
echo Test the packaged application on Windows before replacing your existing copy.
endlocal
