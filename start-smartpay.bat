@echo off
title SmartPay - AI-Powered Digital Payment Simulator
color 0B

echo ======================================================================
echo    SmartPay: AI-Powered Digital Payment Simulator
echo    College Project Launcher (Frontend + Backend + MySQL)
echo ======================================================================
echo.

:: Check Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    pause
    exit /b 1
)

echo [1/3] Verifying and Seeding Database...
cd backend
call npm run seed
if %errorlevel% neq 0 (
    echo [WARNING] Database seed encountered an issue. Please verify MySQL service is running.
)
cd ..

echo.
echo [2/3] Starting SmartPay Backend API on port 5000...
start "SmartPay Backend Server" cmd /k "cd backend && npm start"

timeout /t 3 /nobreak >nul

echo.
echo [3/3] Starting SmartPay Frontend on port 5173...
start "SmartPay Frontend Client" cmd /k "cd frontend && npm run dev"

timeout /t 2 /nobreak >nul

echo.
echo Opening SmartPay Web Application in your default browser...
start http://localhost:5173

echo.
echo ======================================================================
echo    SmartPay is running!
echo    - Frontend: http://localhost:5173
echo    - Backend:  http://localhost:5000
echo    - Default Demo Password: Demo@1234
echo ======================================================================
echo.
pause
