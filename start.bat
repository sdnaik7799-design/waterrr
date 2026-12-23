@echo off
cd /d "%~dp0"
title AquaSentinel Setup

where node >nul 2>&1 || (echo Node.js is not installed. Get it from https://nodejs.org & goto fail)

echo Closing old AquaSentinel servers...
powershell -NoProfile -Command "foreach($i in (Get-NetTCPConnection -State Listen -LocalPort 5000,5173 -ErrorAction SilentlyContinue).OwningProcess | Sort-Object -Unique){$p=Get-Process -Id $i; if($p.ProcessName -eq 'node'){Stop-Process -Id $i -Force}else{Write-Host ('Port 5000 or 5173 is used by '+$p.ProcessName); exit 1}}" || goto fail

if not exist backend\.env copy backend\.env.example backend\.env >nul

echo Installing (first time needs internet)...
if not exist backend\node_modules call npm --prefix backend install || goto fail
if not exist frontend\node_modules call npm --prefix frontend install || goto fail

echo Preparing database...
cd backend
call npx prisma generate || goto fail
call npx prisma migrate deploy || goto fail
call npx tsx prisma/seed.ts || goto fail
cd ..

start "AquaSentinel Backend" cmd /k npm --prefix backend run dev
start "AquaSentinel Frontend" cmd /k npm --prefix frontend run dev
timeout /t 8 >nul
start http://localhost:5173
exit /b 0

:fail
echo.
echo Something failed. Take a screenshot of this window.
pause
exit /b 1
