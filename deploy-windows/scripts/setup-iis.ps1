<#
  สร้าง IIS site แบบ reverse proxy — รันแบบ Administrator (รันซ้ำได้)
  ต้องติดตั้ง: IIS, URL Rewrite, Application Request Routing (ARR) ก่อน
  ตัวอย่าง: .\scripts\setup-iis.ps1 -HostName exhibition.example.go.th -SiteDir C:\inetpub\rambhai -CertThumbprint <ลายนิ้วมือ>
#>
param(
  [Parameter(Mandatory)][string]$HostName,
  [string]$SiteName = 'RambhaiKpi',
  [string]$SiteDir = 'C:\inetpub\rambhai',
  [string]$CertThumbprint = '',
  [int]$Port = 5000
)
$ErrorActionPreference = 'Stop'
Import-Module WebAdministration
$AppDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$appcmd = Join-Path $env:windir 'system32\inetsrv\appcmd.exe'
New-Item -ItemType Directory -Force $SiteDir | Out-Null

# web.config: ชี้พอร์ต Node ตามที่ระบุ
$cfg = Get-Content (Join-Path $AppDir 'web.config') -Raw -Encoding UTF8
$cfg = $cfg -replace 'http://127\.0\.0\.1:\d+/', "http://127.0.0.1:$Port/"
[System.IO.File]::WriteAllText((Join-Path $SiteDir 'web.config'), $cfg, (New-Object System.Text.UTF8Encoding($false)))

# เปิด proxy ของ ARR และอนุญาต server variable ที่ web.config ใช้ (ทำซ้ำได้ ไม่เป็นไรถ้ามีอยู่แล้ว)
& $appcmd set config -section:system.webServer/proxy /enabled:"True" /commit:apphost | Out-Null
$sv = & $appcmd list config -section:system.webServer/rewrite/allowedServerVariables 2>$null | Out-String
if ($sv -notmatch 'HTTP_X_FORWARDED_PROTO') {
  & $appcmd set config -section:system.webServer/rewrite/allowedServerVariables /+"[name='HTTP_X_FORWARDED_PROTO']" /commit:apphost | Out-Null
}

if (-not (Get-Website -Name $SiteName -ErrorAction SilentlyContinue)) {
  New-Website -Name $SiteName -PhysicalPath $SiteDir -HostHeader $HostName -Port 80 | Out-Null
  Write-Host "สร้าง IIS site '$SiteName' แล้ว"
} else {
  Write-Host "IIS site '$SiteName' มีอยู่แล้ว — อัปเดต web.config"
}

if ($CertThumbprint) {
  $b = Get-WebBinding -Name $SiteName -Protocol https -ErrorAction SilentlyContinue
  if (-not $b) {
    New-WebBinding -Name $SiteName -Protocol https -Port 443 -HostHeader $HostName -SslFlags 1
    $b = Get-WebBinding -Name $SiteName -Protocol https
  }
  $b.AddSslCertificate($CertThumbprint, 'My')
  Write-Host 'ผูกใบรับรอง HTTPS แล้ว'
} else {
  Write-Warning 'ยังไม่ได้ผูกใบรับรอง HTTPS — web.config บังคับ HTTPS จึงต้องผูกใบรับรองก่อนใช้งานจริง (-CertThumbprint)'
}
Write-Host "IIS site '$SiteName' ชี้ไปที่ http://127.0.0.1:$Port"
