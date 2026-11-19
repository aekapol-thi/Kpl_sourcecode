@echo off
chcp 65001 >nul
echo ปิดเซิร์ฟเวอร์ทดสอบ (พอร์ต 5000 และ 5173) ...
powershell -NoProfile -Command "foreach ($p in 5000,5173) { Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue; Write-Host ('ปิดพอร์ต ' + $p) } }"
timeout /t 3 >nul
