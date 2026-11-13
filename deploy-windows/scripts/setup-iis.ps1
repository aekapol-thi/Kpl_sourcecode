<#
  สร้าง IIS site แบบ reverse proxy — รันแบบ Administrator
  ต้องติดตั้ง: IIS, URL Rewrite, Application Request Routing (ARR) ก่อน
  ตัวอย่าง: .\scripts\setup-iis.ps1 -HostName exhibition.example.go.th -SiteDir C:\inetpub\rambhai
#>
param(
  [Parameter(Mandatory)][string]$HostName,
  [string]$SiteName = 'RambhaiKpi',
  [string]$SiteDir = 'C:\inetpub\rambhai',
  [string]$CertThumbprint = ''
)
$ErrorActionPreference = 'Stop'
Import-Module WebAdministration
$AppDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
New-Item -ItemType Directory -Force $SiteDir | Out-Null
Copy-Item (Join-Path $AppDir 'web.config') (Join-Path $SiteDir 'web.config') -Force

# เปิด proxy ของ ARR
& "$env:windir\system32\inetsrv\appcmd.exe" set config -section:system.webServer/proxy /enabled:"True" /commit:apphost

if (-not (Get-Website -Name $SiteName -ErrorAction SilentlyContinue)) {
  New-Website -Name $SiteName -PhysicalPath $SiteDir -HostHeader $HostName -Port 80 | Out-Null
}
if ($CertThumbprint) {
  New-WebBinding -Name $SiteName -Protocol https -Port 443 -HostHeader $HostName -SslFlags 1
  (Get-WebBinding -Name $SiteName -Protocol https).AddSslCertificate($CertThumbprint, 'My')
} else {
  Write-Warning 'ยังไม่ได้ผูกใบรับรอง HTTPS — ระบบจะบังคับ HTTPS ตาม web.config จึงต้องผูกใบรับรองก่อนใช้งานจริง (-CertThumbprint)'
}
Write-Host "สร้าง IIS site '$SiteName' แล้ว ชี้ไปที่ http://127.0.0.1:5000"
