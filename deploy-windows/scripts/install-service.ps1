<#
  ติดตั้งระบบเป็น Windows Service ด้วย NSSM (https://nssm.cc) — รันด้วย PowerShell แบบ Administrator
  ตัวอย่าง: .\scripts\install-service.ps1 -Port 5000
#>
param(
  [string]$ServiceName = 'RambhaiKpiExhibition',
  [int]$Port = 5000,
  [string]$NssmPath = 'nssm'
)
$ErrorActionPreference = 'Stop'
$AppDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Node = (Get-Command node -ErrorAction Stop).Source
if (-not (Get-Command $NssmPath -ErrorAction SilentlyContinue)) { throw 'ไม่พบ nssm — ดาวน์โหลดจาก nssm.cc แล้วใส่ PATH หรือระบุ -NssmPath' }
if (-not (Test-Path (Join-Path $AppDir 'node_modules'))) { Write-Host 'กำลังติดตั้ง dependencies...'; Push-Location $AppDir; npm ci --omit=dev; Pop-Location }
New-Item -ItemType Directory -Force (Join-Path $AppDir 'logs') | Out-Null

& $NssmPath install $ServiceName $Node 'dist\src\index.js'
& $NssmPath set $ServiceName AppDirectory $AppDir
& $NssmPath set $ServiceName AppEnvironmentExtra "NODE_ENV=production" "PORT=$Port" "AUTO_RESTART_AFTER_INSTALL=true"
& $NssmPath set $ServiceName Start SERVICE_AUTO_START
& $NssmPath set $ServiceName AppExit Default Restart
& $NssmPath set $ServiceName AppRestartDelay 3000
& $NssmPath set $ServiceName AppStdout (Join-Path $AppDir 'logs\service.out.log')
& $NssmPath set $ServiceName AppStderr (Join-Path $AppDir 'logs\service.err.log')
& $NssmPath set $ServiceName AppRotateFiles 1
& $NssmPath set $ServiceName AppRotateBytes 10485760
# รันด้วยบัญชีสิทธิ์ต่ำ (ไม่ใช่ LocalSystem) ถ้าหน่วยงานมีนโยบาย: nssm set <ชื่อ> ObjectName <DOMAIN\user> <password>
Start-Service $ServiceName
Write-Host "เริ่มบริการ $ServiceName แล้ว — เปิด http://localhost:$Port/install เพื่อติดตั้งระบบ (ตั้งค่า DB และ Superadmin)"
