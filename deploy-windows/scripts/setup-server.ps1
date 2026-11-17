<#
  .SYNOPSIS
  ติดตั้งระบบบน Windows Server 2022 ในคำสั่งเดียว: ตรวจความพร้อม -> สร้างฐานข้อมูล MySQL -> npm ci -> Windows Service
  -> Firewall -> IIS reverse proxy -> ตรวจว่าระบบพร้อมให้เปิดหน้า /install

  .DESCRIPTION
  รันด้วย PowerShell แบบ Administrator จากโฟลเดอร์ deploy-windows
  สิ่งที่ต้องติดตั้งไว้ก่อน (ไม่ดาวน์โหลดให้ เพราะเซิร์ฟเวอร์ภาครัฐมักไม่ต่ออินเทอร์เน็ต):
    Node.js 20/22 LTS, MySQL 8 (หรือ MariaDB 10.5+), NSSM, IIS URL Rewrite, IIS Application Request Routing (ARR)
  สคริปต์สร้างบทบาท IIS (Web-Server) ให้เองถ้ายังไม่มี

  รันซ้ำได้: บริการและ IIS site จะถูกอัปเดต ส่วนฐานข้อมูลจะถูกข้ามถ้าติดตั้งระบบเสร็จแล้ว (มีไฟล์ .env)
  เพื่อไม่ให้หมุนรหัสผ่านฐานข้อมูลของระบบที่ใช้งานอยู่ (บังคับได้ด้วย -ForceDatabase)

  .EXAMPLE
  .\scripts\setup-server.ps1 -HostName exhibition.example.go.th -CertThumbprint 1A2B3C...
  .EXAMPLE
  .\scripts\setup-server.ps1 -DryRun -HostName exhibition.example.go.th     # ดูว่าจะทำอะไรโดยยังไม่เปลี่ยนแปลงอะไร
  .EXAMPLE
  .\scripts\setup-server.ps1 -SkipDatabase -SkipIis                          # เฉพาะ npm ci + Windows Service
#>
[CmdletBinding()]
param(
  [string]$HostName = '',
  [string]$CertThumbprint = '',
  [string]$SiteName = 'RambhaiKpi',
  [string]$SiteDir = 'C:\inetpub\rambhai',
  [string]$ServiceName = 'RambhaiKpiExhibition',
  [int]$Port = 5000,
  [string]$NssmPath = 'nssm',
  [string]$MySqlExe = '',
  [string]$DbHost = '127.0.0.1',
  [int]$DbPort = 3306,
  [string]$DbName = 'rambhai',
  [string]$DbUser = 'rambhai_app',
  [string]$DbAppUserHost = '127.0.0.1',
  [string]$DbAdminUser = 'root',
  [string]$InstallAllowedIps = '',
  [switch]$SkipDatabase,
  [switch]$SkipIis,
  [switch]$SkipFirewall,
  [switch]$ForceDatabase,
  [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
$AppDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$script:Warnings = New-Object System.Collections.ArrayList
$script:CredFile = $null

function Info($m) { Write-Host $m }
function Ok($m) { Write-Host "  [OK] $m" -ForegroundColor Green }
function Warn($m) { [void]$script:Warnings.Add($m); Write-Host "  [!]  $m" -ForegroundColor Yellow }
function Fail($m) { Write-Host "  [X]  $m" -ForegroundColor Red }
function Title($n, $t) { Write-Host ''; Write-Host "== [$n/6] $t ==" -ForegroundColor Cyan }

# ---------- ตรวจพารามิเตอร์ ----------
if (-not $SkipIis -and -not $HostName) { throw 'ต้องระบุ -HostName (ชื่อโดเมนของเว็บ) หรือใช้ -SkipIis' }
foreach ($v in @(@('DbName', $DbName), @('DbUser', $DbUser))) {
  if ($v[1] -notmatch '^[A-Za-z0-9_]{1,32}$') { throw "$($v[0]) ใช้ได้เฉพาะ A-Z a-z 0-9 _ (ไม่เกิน 32 ตัว)" }
}
if ($DbAppUserHost -notmatch '^[A-Za-z0-9_.:%-]{1,60}$') { throw 'DbAppUserHost ไม่ถูกต้อง' }
if ($DbAdminUser -notmatch '^[A-Za-z0-9_.-]{1,32}$') { throw 'DbAdminUser ไม่ถูกต้อง' }
if ($Port -lt 1 -or $Port -gt 65535) { throw 'Port ไม่ถูกต้อง' }

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin -and -not $DryRun) { throw 'ต้องรัน PowerShell แบบ Administrator (คลิกขวา -> Run as administrator)' }

# บันทึกการทำงาน (ไม่เขียนรหัสผ่านใดลงไฟล์นี้)
New-Item -ItemType Directory -Force (Join-Path $AppDir 'logs') | Out-Null
$logFile = Join-Path $AppDir ("logs\setup-{0}.log" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
try { Start-Transcript -Path $logFile | Out-Null } catch { }

Info '=== ติดตั้งระบบนิทรรศการเสมือนจริง รำไพพรรณี / สถาบันพระปกเกล้า ==='
Info "โฟลเดอร์แอป : $AppDir"
if ($DryRun) { Write-Host '*** โหมด DryRun: แสดงสิ่งที่จะทำเท่านั้น ไม่เปลี่ยนแปลงระบบ ***' -ForegroundColor Magenta }

try {
  # =====================================================================
  Title 1 'ตรวจความพร้อมของเครื่อง'
  $missing = New-Object System.Collections.ArrayList

  # Node.js
  $node = Get-Command node -ErrorAction SilentlyContinue
  if ($node) {
    $nv = (& node -v).Trim()
    if ($nv -match '^v(\d+)\.' -and [int]$Matches[1] -ge 20) { Ok "Node.js $nv" }
    else { [void]$missing.Add("Node.js เวอร์ชัน 20 ขึ้นไป (พบ $nv) — https://nodejs.org (LTS, 64-bit)") }
  } else { [void]$missing.Add('Node.js 20/22 LTS — https://nodejs.org (ติดตั้งแล้วเปิด PowerShell ใหม่)') }

  # NSSM
  if (Get-Command $NssmPath -ErrorAction SilentlyContinue) { Ok 'NSSM' }
  else { [void]$missing.Add('NSSM — https://nssm.cc (แตก zip แล้วใส่ nssm.exe ใน PATH หรือใช้ -NssmPath)') }

  # mysql.exe (เฉพาะขั้นสร้างฐานข้อมูล)
  $skipDbReason = $null
  if ($SkipDatabase) { $skipDbReason = 'ระบุ -SkipDatabase' }
  elseif ((Test-Path (Join-Path $AppDir '.env')) -and -not $ForceDatabase) { $skipDbReason = 'พบไฟล์ .env (ติดตั้งระบบแล้ว) — ไม่หมุนรหัสผ่านฐานข้อมูล ใช้ -ForceDatabase หากต้องการ' }
  if ($skipDbReason) { Info "  ข้ามขั้นฐานข้อมูล: $skipDbReason" }
  else {
    if (-not $MySqlExe) {
      $c = Get-Command mysql -ErrorAction SilentlyContinue
      if ($c) { $MySqlExe = $c.Source }
      else {
        $cand = @(Get-ChildItem 'C:\Program Files\MySQL\MySQL Server *\bin\mysql.exe', 'C:\Program Files\MariaDB *\bin\mysql.exe' -ErrorAction SilentlyContinue | Sort-Object FullName -Descending)
        if ($cand.Count -gt 0) { $MySqlExe = $cand[0].FullName }
      }
    }
    if ($MySqlExe -and (Test-Path $MySqlExe)) { Ok "mysql client: $MySqlExe" }
    else { [void]$missing.Add('mysql.exe (ไคลเอนต์ MySQL) — ติดตั้ง MySQL Server/Client หรือระบุ -MySqlExe หรือใช้ -SkipDatabase แล้วสร้างฐานข้อมูลเอง (ดู README ข้อ 2)') }
  }

  # IIS
  if (-not $SkipIis) {
    if (-not (Get-Service W3SVC -ErrorAction SilentlyContinue)) {
      if ($DryRun) { Warn 'ยังไม่มี IIS — จะติดตั้งบทบาท Web-Server ให้อัตโนมัติ' }
      elseif (Get-Command Install-WindowsFeature -ErrorAction SilentlyContinue) {
        Info '  กำลังติดตั้งบทบาท IIS (Web-Server)...'
        $r = Install-WindowsFeature -Name Web-Server, Web-Filtering, Web-Mgmt-Console -IncludeManagementTools
        if (-not $r.Success) { [void]$missing.Add('ติดตั้งบทบาท IIS ไม่สำเร็จ — ติดตั้งเองผ่าน Server Manager') } else { Ok 'ติดตั้ง IIS แล้ว' }
      } else { [void]$missing.Add('IIS (Web-Server) — ติดตั้งผ่าน Server Manager > Add Roles and Features') }
    } else { Ok 'IIS' }
    if (Test-Path 'HKLM:\SOFTWARE\Microsoft\IIS Extensions\URL Rewrite') { Ok 'IIS URL Rewrite' }
    else { [void]$missing.Add('IIS URL Rewrite Module (rewrite_amd64_*.msi) — https://www.iis.net/downloads/microsoft/url-rewrite') }
    if (Test-Path 'HKLM:\SOFTWARE\Microsoft\IIS Extensions\Application Request Routing') { Ok 'IIS Application Request Routing (ARR)' }
    else { [void]$missing.Add('IIS Application Request Routing 3.0 (requestRouter_amd64.msi) — https://www.iis.net/downloads/microsoft/application-request-routing') }
  }

  if ($missing.Count -gt 0) {
    Write-Host ''
    foreach ($m in $missing) { Fail "ยังไม่มี: $m" }
    if ($DryRun) { Warn 'DryRun: พบรายการที่ขาด (ด้านบน) — การติดตั้งจริงจะหยุดที่ขั้นนี้' }
    else { throw 'ติดตั้งรายการที่ขาดให้ครบแล้วรันสคริปต์ใหม่ (รันซ้ำได้ปลอดภัย)' }
  }

  # =====================================================================
  Title 2 'สร้างฐานข้อมูล MySQL และผู้ใช้สำหรับแอป'
  if ($skipDbReason) { Info "  (ข้าม) $skipDbReason" }
  elseif ($DryRun) { Info "  (DryRun) จะสร้างฐานข้อมูล '$DbName' (utf8mb4) และผู้ใช้ '$DbUser'@'$DbAppUserHost' พร้อมรหัสผ่านสุ่ม บันทึกที่ db-credentials.txt" }
  else {
    Info "  เชื่อมต่อ MySQL ที่ ${DbHost}:${DbPort} ด้วยผู้ดูแล '$DbAdminUser'"
    $sec = Read-Host "  ใส่รหัสผ่านของ MySQL '$DbAdminUser'" -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    $adminPw = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)

    # รหัสผ่านแอป: สุ่ม 28 ตัว (A-Z a-z 0-9) มีทั้งตัวอักษรและตัวเลข — ไม่มีอักขระที่ต้อง escape
    $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'.ToCharArray()
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    do {
      $buf = New-Object byte[] 28
      $rng.GetBytes($buf)
      $appPw = -join ($buf | ForEach-Object { $chars[$_ % $chars.Length] })
    } until ($appPw -cmatch '[A-Za-z]' -and $appPw -match '[0-9]')

    $ini = [IO.Path]::GetTempFileName()
    try {
      & icacls $ini /inheritance:r /grant:r "$([Security.Principal.WindowsIdentity]::GetCurrent().Name):F" | Out-Null
      $esc = $adminPw.Replace('\', '\\').Replace('"', '\"')
      [IO.File]::WriteAllText($ini, "[client]`nuser=$DbAdminUser`npassword=`"$esc`"`nhost=$DbHost`nport=$DbPort`n", (New-Object Text.UTF8Encoding($false)))
      $adminPw = $null

      $sql = @"
CREATE DATABASE IF NOT EXISTS ``$DbName`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DbUser'@'$DbAppUserHost' IDENTIFIED BY '$appPw';
ALTER USER '$DbUser'@'$DbAppUserHost' IDENTIFIED BY '$appPw';
GRANT ALL PRIVILEGES ON ``$DbName``.* TO '$DbUser'@'$DbAppUserHost';
FLUSH PRIVILEGES;
"@
      $out = & $MySqlExe "--defaults-extra-file=$ini" --default-character-set=utf8mb4 -e $sql 2>&1
      if ($LASTEXITCODE -ne 0) { throw "สร้างฐานข้อมูลไม่สำเร็จ (รหัสผ่านผู้ดูแลผิด หรือสิทธิ์ไม่พอ?): $($out | Out-String)" }
    } finally {
      if (Test-Path $ini) { Remove-Item $ini -Force }
    }
    Ok "สร้างฐานข้อมูล '$DbName' และผู้ใช้ '$DbUser' แล้ว"

    # เก็บรหัสผ่านไว้ในไฟล์ที่เปิดได้เฉพาะ Administrators/SYSTEM (ไม่แสดงบนหน้าจอ/ไม่ลงบันทึก)
    $script:CredFile = Join-Path $AppDir 'db-credentials.txt'
    $credText = "ข้อมูลฐานข้อมูลสำหรับหน้า /install (ลบไฟล์นี้ทิ้งทันทีหลังติดตั้งเสร็จ)`r`n" +
                "Host     : $DbHost`r`nPort     : $DbPort`r`nDatabase : $DbName`r`nUser     : $DbUser`r`nPassword : $appPw`r`n"
    [IO.File]::WriteAllText($script:CredFile, $credText, (New-Object Text.UTF8Encoding($true)))
    & icacls $script:CredFile /inheritance:r /grant:r '*S-1-5-32-544:F' '*S-1-5-18:F' | Out-Null
    $appPw = $null
    Ok "บันทึกข้อมูลเชื่อมต่อที่ $script:CredFile (อ่านได้เฉพาะ Administrators)"
  }

  # =====================================================================
  Title 3 'ติดตั้ง dependencies (npm ci)'
  if ($DryRun) { Info '  (DryRun) จะรัน: npm ci --omit=dev' }
  else {
    Push-Location $AppDir
    try {
      & npm ci --omit=dev
      if ($LASTEXITCODE -ne 0) { throw 'npm ci ล้มเหลว (ตรวจว่าเซิร์ฟเวอร์เข้าถึง npm registry หรือมี mirror ภายใน)' }
    } finally { Pop-Location }
    Ok 'ติดตั้ง dependencies แล้ว'
  }

  # =====================================================================
  Title 4 "ติดตั้งเป็น Windows Service ($ServiceName)"
  if ($DryRun) { Info "  (DryRun) จะรัน install-service.ps1 -Port $Port (เริ่มอัตโนมัติ + เริ่มใหม่เองเมื่อโปรเซสจบ)" }
  else {
    $svcArgs = @{ ServiceName = $ServiceName; Port = $Port; NssmPath = $NssmPath }
    if ($InstallAllowedIps) { $svcArgs.InstallAllowedIps = $InstallAllowedIps }
    & (Join-Path $PSScriptRoot 'install-service.ps1') @svcArgs
    Ok "บริการ $ServiceName ทำงานอยู่"
  }

  # =====================================================================
  Title 5 'Windows Firewall และ IIS'
  if ($SkipFirewall) { Info '  (ข้ามไฟร์วอลล์: -SkipFirewall)' }
  elseif ($DryRun) { Info '  (DryRun) จะเปิดพอร์ต 80/443 ขาเข้า และตรวจว่าพอร์ต แอป/MySQL ไม่ถูกเปิดสู่ภายนอก' }
  else {
    if (-not (Get-NetFirewallRule -DisplayName 'Rambhai HTTP/HTTPS' -ErrorAction SilentlyContinue)) {
      New-NetFirewallRule -DisplayName 'Rambhai HTTP/HTTPS' -Direction Inbound -Protocol TCP -LocalPort 80, 443 -Action Allow | Out-Null
      Ok 'เปิดพอร์ต 80/443 ขาเข้า'
    } else { Ok 'กฎไฟร์วอลล์ 80/443 มีอยู่แล้ว' }
    # พอร์ตของแอปและ MySQL ต้องไม่เปิดสู่ภายนอก (ผู้ใช้เข้าผ่าน IIS 80/443 เท่านั้น)
    $allowPorts = @(Get-NetFirewallRule -Direction Inbound -Action Allow -Enabled True -ErrorAction SilentlyContinue |
        Get-NetFirewallPortFilter -ErrorAction SilentlyContinue |
        Where-Object { $_.Protocol -eq 'TCP' } |
        ForEach-Object { $_.LocalPort })
    if ($allowPorts -contains "$Port") { Warn "มีกฎไฟร์วอลล์เปิดพอร์ต $Port ขาเข้า — ควรปิดให้เหลือเฉพาะ 80/443" }
    if ($allowPorts -contains '3306') { Warn 'มีกฎไฟร์วอลล์เปิดพอร์ต 3306 (MySQL) ขาเข้า — ควรจำกัดเฉพาะ IP ที่จำเป็น' }
  }
  if ($SkipIis) { Info '  (ข้าม IIS: -SkipIis)' }
  elseif ($DryRun) { Info "  (DryRun) จะรัน setup-iis.ps1 สร้าง site '$SiteName' ($HostName) ชี้ไป http://127.0.0.1:$Port" }
  else {
    $iisArgs = @{ HostName = $HostName; SiteName = $SiteName; SiteDir = $SiteDir; Port = $Port }
    if ($CertThumbprint) { $iisArgs.CertThumbprint = $CertThumbprint }
    & (Join-Path $PSScriptRoot 'setup-iis.ps1') @iisArgs
    if (-not $CertThumbprint) { Warn 'ยังไม่ผูกใบรับรอง HTTPS — รัน setup-server.ps1 หรือ setup-iis.ps1 ซ้ำพร้อม -CertThumbprint' }
  }

  # =====================================================================
  Title 6 'ตรวจว่าระบบพร้อมให้ติดตั้ง'
  if ($DryRun) { Info "  (DryRun) จะตรวจ http://127.0.0.1:$Port/api/install/status" }
  else {
    $ready = $false
    for ($i = 0; $i -lt 30 -and -not $ready; $i++) {
      try {
        $r = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/api/install/status" -UseBasicParsing -TimeoutSec 3
        if ($r.StatusCode -eq 200) { $ready = $true }
      } catch { Start-Sleep -Seconds 1 }
    }
    if ($ready) { Ok "แอปตอบสนองที่พอร์ต $Port" }
    else { Warn "แอปยังไม่ตอบสนองภายใน 30 วินาที — ดู $AppDir\logs\service.err.log" }
  }

  # =====================================================================
  Write-Host ''
  Write-Host '=============================== สรุป ===============================' -ForegroundColor Cyan
  if ($DryRun) { Write-Host 'DryRun เสร็จสิ้น — ยังไม่ได้เปลี่ยนแปลงระบบ' -ForegroundColor Magenta }
  else {
    Write-Host 'ขั้นตอนถัดไป:' -ForegroundColor Green
    Write-Host "  1) เปิดเบราว์เซอร์ **บนเครื่องเซิร์ฟเวอร์นี้** ไปที่  http://localhost:$Port/install"
    if ($script:CredFile) { Write-Host "  2) กรอกข้อมูลฐานข้อมูลจากไฟล์  $script:CredFile  แล้วกำหนด Superadmin" }
    else { Write-Host '  2) กรอกข้อมูลฐานข้อมูลของคุณ แล้วกำหนด Superadmin' }
    Write-Host '  3) กดติดตั้ง — ระบบจะเริ่มใหม่เองประมาณ 10 วินาที แล้วเข้าสู่ระบบที่ /admin'
    if ($script:CredFile) { Write-Host "  4) ติดตั้งเสร็จแล้ว ลบไฟล์ข้อมูลรหัสผ่าน:  Remove-Item '$script:CredFile'" }
    if (-not $SkipIis) { Write-Host "  5) เว็บสาธารณะ: https://$HostName/" }
  }
  if ($script:Warnings.Count -gt 0) {
    Write-Host ''
    Write-Host 'ข้อควรทราบ:' -ForegroundColor Yellow
    foreach ($w in $script:Warnings) { Write-Host "  - $w" -ForegroundColor Yellow }
  }
  Write-Host "บันทึกการทำงาน: $logFile"
}
catch {
  Write-Host ''
  Fail $_.Exception.Message
  Write-Host "บันทึกการทำงาน: $logFile" -ForegroundColor DarkGray
  try { Stop-Transcript | Out-Null } catch { }
  exit 1
}
try { Stop-Transcript | Out-Null } catch { }
