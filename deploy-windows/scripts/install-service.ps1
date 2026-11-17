<#
  ติดตั้ง/อัปเดตระบบเป็น Windows Service ด้วย NSSM (https://nssm.cc) — รันด้วย PowerShell แบบ Administrator
  รันซ้ำได้ปลอดภัย: ถ้ามีบริการอยู่แล้วจะอัปเดตค่าและเริ่มใหม่
  ตัวอย่าง: .\scripts\install-service.ps1 -Port 5000
           .\scripts\install-service.ps1 -InstallAllowedIps 203.0.113.10   # ให้ติดตั้งผ่าน /install จาก IP นี้ได้
#>
param(
  [string]$ServiceName = 'RambhaiKpiExhibition',
  [int]$Port = 5000,
  [string]$NssmPath = 'nssm',
  [string]$InstallAllowedIps = ''
)
$ErrorActionPreference = 'Stop'
$AppDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Node = (Get-Command node -ErrorAction Stop).Source
if (-not (Get-Command $NssmPath -ErrorAction SilentlyContinue)) { throw 'ไม่พบ nssm — ดาวน์โหลดจาก nssm.cc แล้วใส่ PATH หรือระบุ -NssmPath' }
if (-not (Test-Path (Join-Path $AppDir 'node_modules'))) {
  Write-Host 'กำลังติดตั้ง dependencies...'
  Push-Location $AppDir
  try { npm ci --omit=dev; if ($LASTEXITCODE -ne 0) { throw 'npm ci ล้มเหลว' } } finally { Pop-Location }
}
New-Item -ItemType Directory -Force (Join-Path $AppDir 'logs') | Out-Null

$exists = [bool](Get-Service -Name $ServiceName -ErrorAction SilentlyContinue)
if ($exists) {
  Write-Host "พบบริการ $ServiceName อยู่แล้ว — อัปเดตค่าและเริ่มใหม่"
  & $NssmPath stop $ServiceName | Out-Null
  & $NssmPath set $ServiceName Application $Node | Out-Null
  & $NssmPath set $ServiceName AppParameters 'dist\src\index.js' | Out-Null
} else {
  & $NssmPath install $ServiceName $Node 'dist\src\index.js' | Out-Null
}

$envExtra = @('NODE_ENV=production', "PORT=$Port", 'AUTO_RESTART_AFTER_INSTALL=true')
if ($InstallAllowedIps) { $envExtra += "INSTALL_ALLOWED_IPS=$InstallAllowedIps" }
& $NssmPath set $ServiceName AppDirectory $AppDir | Out-Null
& $NssmPath set $ServiceName AppEnvironmentExtra $envExtra | Out-Null
& $NssmPath set $ServiceName Start SERVICE_AUTO_START | Out-Null
& $NssmPath set $ServiceName AppExit Default Restart | Out-Null
& $NssmPath set $ServiceName AppRestartDelay 3000 | Out-Null
& $NssmPath set $ServiceName AppStdout (Join-Path $AppDir 'logs\service.out.log') | Out-Null
& $NssmPath set $ServiceName AppStderr (Join-Path $AppDir 'logs\service.err.log') | Out-Null
& $NssmPath set $ServiceName AppRotateFiles 1 | Out-Null
& $NssmPath set $ServiceName AppRotateBytes 10485760 | Out-Null
# รันด้วยบัญชีสิทธิ์ต่ำ (ไม่ใช่ LocalSystem) ถ้าหน่วยงานมีนโยบาย: nssm set <ชื่อ> ObjectName <DOMAIN\user> <password>
Start-Service $ServiceName
Write-Host "เริ่มบริการ $ServiceName แล้ว — เปิด http://localhost:$Port/install เพื่อติดตั้งระบบ (ตั้งค่า DB และ Superadmin)"
