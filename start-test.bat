@echo off
chcp 65001 >nul
title Test launcher - Rambhai exhibition
set "ROOT=%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] ไม่พบ Node.js - ติดตั้งจาก https://nodejs.org ก่อน
  pause
  exit /b 1
)

if not exist "%ROOT%frontend\node_modules\vite\bin\vite.js" (
  echo [ERROR] ยังไม่ได้ติดตั้งแพ็กเกจฝั่งหน้าเว็บ - รันคำสั่ง npm install ในโฟลเดอร์ frontend ก่อน
  pause
  exit /b 1
)

echo เปิด API จำลอง (พอร์ต 5000) ...
start "Mock API :5000" cmd /k node "%ROOT%dev-mock\mock.cjs"

echo เปิดหน้าเว็บ (พอร์ต 5173) ...
start "Frontend :5173" /D "%ROOT%frontend" cmd /k node node_modules\vite\bin\vite.js --port 5173

echo รอระบบเริ่มทำงาน ...
timeout /t 7 /nobreak >nul
start "" http://localhost:5173/

echo.
echo เปิดแล้วที่ http://localhost:5173/   (ห้อง 3 มิติ: /exhibition/rambhai-exhibition)
echo ปิดการทดสอบ: ปิดหน้าต่างสีดำ 2 หน้าต่าง หรือรัน stop-test.bat
timeout /t 5 >nul
