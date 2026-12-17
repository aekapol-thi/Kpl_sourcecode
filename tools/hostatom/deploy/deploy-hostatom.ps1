<#
  อัปเดตเว็บบน Host ATOM (Plesk) ด้วยคลิกเดียว — ส่งเฉพาะไฟล์ที่เปลี่ยนจากครั้งก่อนผ่าน FTP แล้วสั่งรีสตาร์ตแอป
  เรียกผ่าน "อัปเดต-HostATOM.cmd" (ดับเบิลคลิก)

  - ต้นทาง: โฟลเดอร์ rambhai-exhibition ที่อยู่ข้างไฟล์นี้ (สร้างโดย tools/build_hostatom.py)
  - ไม่ส่ง/ไม่ทับ: .env · public/uploads · knowledge-sources · tmp · logs · node_modules (ยกเว้นสั่ง -WithModules)
  - ครั้งแรกจะถามที่อยู่ FTP แล้วจำไว้ใน hostatom-ftp.json (ไม่เก็บรหัสผ่าน — ถามทุกครั้ง)
  - จำว่าไฟล์ไหนส่งไปแล้วใน hostatom-deploy-state.json ครั้งต่อไปส่งเฉพาะไฟล์ที่เปลี่ยน
  - ตัวเลือก: -All ส่งทุกไฟล์ใหม่หมด · -WithModules ส่ง node_modules ด้วย (ครั้งแรกบนเซิร์ฟเวอร์ใหม่) · -Setup ตั้งค่าที่อยู่ FTP ใหม่
#>
param([switch]$All, [switch]$WithModules, [switch]$Setup)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Root  = $PSScriptRoot
$Src   = Join-Path $Root 'rambhai-exhibition'
$Cfg   = Join-Path $Root 'hostatom-ftp.json'
$State = Join-Path $Root 'hostatom-deploy-state.json'

function Say($msg, $color = 'Gray') { Write-Host $msg -ForegroundColor $color }

if (-not (Test-Path (Join-Path $Src 'app.js'))) {
  Say "ไม่พบโฟลเดอร์แอป: $Src" Red
  Say 'ให้สร้างแพ็กเกจก่อนด้วย  python tools\build_hostatom.py' Yellow
  exit 1
}

# ---------- ตั้งค่าที่อยู่ FTP (ครั้งแรก หรือสั่ง -Setup) ----------
function Ask($label, $default) {
  $hint = if ($default) { " [$default]" } else { '' }
  $v = Read-Host "$label$hint"
  if ([string]::IsNullOrWhiteSpace($v)) { return $default } else { return $v.Trim() }
}
$conf = $null
if ((Test-Path $Cfg) -and -not $Setup) {
  $conf = Get-Content $Cfg -Raw -Encoding UTF8 | ConvertFrom-Json
} else {
  Say ''
  Say '=== ตั้งค่าการเชื่อมต่อ (ดูได้ที่ Plesk > เว็บไซต์ > FTP Access) ===' Cyan
  $conf = [ordered]@{
    host   = Ask 'ชื่อเซิร์ฟเวอร์ FTP (เช่น โดเมนของเว็บ)' ''
    user   = Ask 'ชื่อผู้ใช้ FTP' ''
    remote = Ask 'โฟลเดอร์แอปบนเซิร์ฟเวอร์ (โฟลเดอร์ที่มี app.js)' '/httpdocs'
    domain = Ask 'โดเมนของเว็บ ไว้ตรวจผลหลังอัปเดต (เว้นว่างได้)' ''
    ftps   = ((Ask 'เข้ารหัสการเชื่อมต่อ (FTPS) y/n' 'y') -match '^[yY]')
  }
  if (-not $conf.host -or -not $conf.user) { Say 'ต้องใส่ชื่อเซิร์ฟเวอร์และชื่อผู้ใช้' Red; exit 1 }
  $conf.host = ($conf.host -replace '^(ftps?|https?)://', '').TrimEnd('/')
  $conf.remote = '/' + $conf.remote.Trim('/')
  $conf.domain = ($conf.domain -replace '^https?://', '').TrimEnd('/')
  ($conf | ConvertTo-Json) | Set-Content $Cfg -Encoding UTF8
  $conf = Get-Content $Cfg -Raw -Encoding UTF8 | ConvertFrom-Json
  Say "บันทึกการตั้งค่าไว้ที่ $Cfg (ไม่มีรหัสผ่าน)" DarkGray
}

# ---------- รหัสผ่าน: พิมพ์เองทุกครั้ง ไม่เก็บลงไฟล์ ----------
$plain = $env:HOSTATOM_FTP_PASSWORD
if (-not $plain) {
  $sec = Read-Host "รหัสผ่าน FTP ของ $($conf.user)" -AsSecureString
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
}
$cred = New-Object Net.NetworkCredential($conf.user, $plain)

# ---------- FTP ----------
function Url($rel) {
  $parts = @($conf.remote.Trim('/') -split '/') + @($rel -split '[\\/]') | Where-Object { $_ }
  'ftp://' + $conf.host + '/' + (($parts | ForEach-Object { [Uri]::EscapeDataString($_) }) -join '/')
}
function Req($url, $method) {
  $r = [Net.FtpWebRequest]::Create($url)
  $r.Method = $method
  $r.Credentials = $cred
  $r.EnableSsl = [bool]$conf.ftps
  $r.UsePassive = $true
  $r.UseBinary = $true
  $r.KeepAlive = $true
  $r.Timeout = 60000
  $r.ReadWriteTimeout = 120000
  return $r
}
$madeDirs = @{}
function EnsureDir($relDir) {
  if (-not $relDir) { return }
  $acc = ''
  foreach ($seg in ($relDir -split '[\\/]' | Where-Object { $_ })) {
    $acc = if ($acc) { "$acc/$seg" } else { $seg }
    if ($madeDirs.ContainsKey($acc)) { continue }
    try { (Req (Url $acc) ([Net.WebRequestMethods+Ftp]::MakeDirectory)).GetResponse().Close() } catch {}  # มีอยู่แล้ว = ข้าม
    $madeDirs[$acc] = $true
  }
}
function Upload($localPath, $rel) {
  for ($try = 1; $try -le 3; $try++) {
    try {
      $r = Req (Url $rel) ([Net.WebRequestMethods+Ftp]::UploadFile)
      $bytes = [IO.File]::ReadAllBytes($localPath)
      $r.ContentLength = $bytes.Length
      $s = $r.GetRequestStream(); $s.Write($bytes, 0, $bytes.Length); $s.Close()
      $r.GetResponse().Close()
      return
    } catch {
      if ($try -eq 3) { throw }
      Start-Sleep -Seconds (2 * $try)
    }
  }
}

# ทดสอบเข้าระบบก่อน (รหัสผิด/โฟลเดอร์ผิด จะรู้ทันที)
Say ''
Say "เชื่อมต่อ $($conf.host) ..." Cyan
try {
  (Req ((Url '') + '/') ([Net.WebRequestMethods+Ftp]::ListDirectory)).GetResponse().Close()
} catch {
  Say "เชื่อมต่อไม่ได้: $($_.Exception.InnerException.Message) $($_.Exception.Message)" Red
  Say '- ตรวจชื่อผู้ใช้/รหัสผ่าน FTP และโฟลเดอร์แอป (รันใหม่ด้วย -Setup เพื่อแก้การตั้งค่า)' Yellow
  Say '- ถ้าฟ้องเรื่องใบรับรอง (certificate) ให้ใช้ชื่อโดเมนของเว็บเป็นชื่อเซิร์ฟเวอร์ FTP แทน IP' Yellow
  exit 1
}

# ---------- เลือกไฟล์ที่ต้องส่ง ----------
$skipTop = @('knowledge-sources', 'tmp', 'logs', '.git')
if (-not $WithModules) { $skipTop += 'node_modules' }
$files = Get-ChildItem $Src -Recurse -File -Force | ForEach-Object {
  $rel = $_.FullName.Substring($Src.Length + 1).Replace('\', '/')
  $top = $rel.Split('/')[0]
  if ($skipTop -contains $top) { return }
  if ($rel -like 'public/uploads/*') { return }
  if ($_.Name -eq '.env' -or $_.Name -like '*.bak') { return }
  if ($rel -match '[^\x00-\x7F]') { return }  # คู่มือภาษาไทย ไม่ต้องอยู่บนเซิร์ฟเวอร์
  [pscustomobject]@{ Rel = $rel; Path = $_.FullName }
}

$key = "$($conf.user)@$($conf.host)$($conf.remote)"
$sent = @{}
if ((Test-Path $State) -and -not $All) {
  $saved = Get-Content $State -Raw -Encoding UTF8 | ConvertFrom-Json
  $mine = $saved.PSObject.Properties[$key]
  if ($mine) { $mine.Value.PSObject.Properties | ForEach-Object { $sent[$_.Name] = $_.Value } }
}
function SaveState {
  $all = @{}
  if (Test-Path $State) {
    (Get-Content $State -Raw -Encoding UTF8 | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $all[$_.Name] = $_.Value }
  }
  $all[$key] = $sent
  ($all | ConvertTo-Json -Depth 4 -Compress) | Set-Content $State -Encoding UTF8
}

$todo = @()
foreach ($f in $files) {
  $h = (Get-FileHash $f.Path -Algorithm MD5).Hash
  if ($sent[$f.Rel] -ne $h) { $todo += [pscustomobject]@{ Rel = $f.Rel; Path = $f.Path; Hash = $h } }
}

$ver = (Get-Content (Join-Path $Src 'public/version.txt') -Raw).Trim()
Say "เวอร์ชันที่จะอัปเดต: $ver" Cyan
if (-not $todo.Count) {
  Say 'ไฟล์บนเซิร์ฟเวอร์เป็นชุดล่าสุดอยู่แล้ว ไม่มีอะไรต้องส่ง (ถ้าต้องการส่งใหม่ทั้งหมด รันด้วย -All)' Green
} else {
  $mb = [math]::Round((($todo | ForEach-Object { (Get-Item $_.Path).Length }) | Measure-Object -Sum).Sum / 1MB, 1)
  Say "ส่ง $($todo.Count) ไฟล์ ($mb MB) ..." Cyan
  # ส่งไฟล์โปรแกรม/หน้าเว็บก่อน ไฟล์ที่ทำให้แอปเริ่มใช้โค้ดใหม่ (dist) ไว้ท้ายสุด
  $todo = @($todo | Sort-Object @{ Expression = { if ($_.Rel -like 'dist/*') { 1 } else { 0 } } }, Rel)
  $i = 0
  try {
    foreach ($t in $todo) {
      $i++
      Write-Progress -Activity 'กำลังส่งไฟล์ขึ้น Host ATOM' -Status "$i / $($todo.Count)  $($t.Rel)" -PercentComplete ([int](100 * $i / $todo.Count))
      EnsureDir ([IO.Path]::GetDirectoryName($t.Rel))
      Upload $t.Path $t.Rel
      $sent[$t.Rel] = $t.Hash
      if ($i % 25 -eq 0) { SaveState }
    }
  } catch {
    SaveState
    Write-Progress -Activity 'กำลังส่งไฟล์ขึ้น Host ATOM' -Completed
    Say "ส่งไฟล์ไม่สำเร็จที่ $($todo[$i-1].Rel): $($_.Exception.Message)" Red
    Say 'รันสคริปต์ซ้ำได้เลย — จะส่งต่อจากไฟล์ที่ค้างอยู่' Yellow
    exit 1
  }
  SaveState
  Write-Progress -Activity 'กำลังส่งไฟล์ขึ้น Host ATOM' -Completed
  Say "ส่งครบ $($todo.Count) ไฟล์" Green
}

# ---------- รีสตาร์ตแอป (Passenger รีสตาร์ตเมื่อไฟล์ tmp/restart.txt เปลี่ยน) ----------
$tmpFile = [IO.Path]::GetTempFileName()
[IO.File]::WriteAllText($tmpFile, (Get-Date).ToString('o'))
try {
  EnsureDir 'tmp'
  Upload $tmpFile 'tmp/restart.txt'
  Say 'สั่งรีสตาร์ตแอปแล้ว' Green
} catch {
  Say "สั่งรีสตาร์ตไม่ได้ ($($_.Exception.Message)) — ไปกด Plesk > Node.js > Restart App เอง" Yellow
} finally { Remove-Item $tmpFile -ErrorAction SilentlyContinue }

# ---------- ตรวจผล ----------
if ($conf.domain) {
  Say 'รอแอปเริ่มทำงาน 30 วินาที ...' DarkGray
  Start-Sleep -Seconds 30
  $base = "https://$($conf.domain)"
  try {
    $got = (Invoke-WebRequest "$base/version.txt?t=$(Get-Random)" -UseBasicParsing -TimeoutSec 30).Content.Trim()
    if ($got -eq $ver) { Say "version.txt = $got  ✔" Green } else { Say "version.txt = $got (ควรเป็น $ver) — ลองเปิดเว็บแล้วกด Ctrl+Shift+R" Yellow }
  } catch { Say "เปิด $base/version.txt ไม่ได้: $($_.Exception.Message)" Yellow }
  try {
    $h = Invoke-RestMethod "$base/api/health" -TimeoutSec 60
    $data = if ($h.data) { $h.data } else { $h }
    if ($null -eq $data.sync_error) { Say "api/health: ปกติ (sync_error = null)  ✔" Green }
    else { Say "api/health: sync_error = $($data.sync_error)" Red }
  } catch { Say "เปิด $base/api/health ไม่ได้: $($_.Exception.Message) — แอปอาจยังเริ่มไม่เสร็จ ลองเปิดอีกครั้งใน 1 นาที" Yellow }
}
Say ''
Say 'เสร็จแล้ว — เปิดเว็บแล้วกด Ctrl+Shift+R 2 ครั้งเพื่อดูของใหม่' Green
