# -*- coding: utf-8 -*-
"""
สร้างชุดติดตั้งสำหรับ Shared Host ของ Host ATOM (Plesk + Phusion Passenger + MariaDB)

ใช้โค้ดชุดเดียวกับ deploy-windows (ฝั่งเซิร์ฟเวอร์ dist/ และหน้าเว็บ public/ ที่ build แล้ว)
แล้วจัดโครงสร้างแบบ "โฟลเดอร์เดียว" ที่ Plesk ใช้ได้ทันที:
  app.js (จุดเริ่มต้นของ Passenger) · node_modules (แนบมาแล้ว ไม่ต้องรัน npm) · public/.htaccess

ผลลัพธ์:
  deploy-hostatom/rambhai-exhibition/        โฟลเดอร์แอป (อัปโหลดทั้งโฟลเดอร์)
  deploy-hostatom/rambhai-hostatom-full-<ver>.zip    ชุดเต็ม (ติดตั้งครั้งแรก)
  deploy-hostatom/rambhai-hostatom-update-<ver>.zip  ชุดอัปเดต (ไม่มี node_modules · .env · uploads)

วิธีใช้:  python tools/build_hostatom.py
"""
import os
import shutil
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIN = os.path.join(ROOT, 'deploy-windows')
PLESK_V66 = os.path.join(ROOT, 'deploy-onefolder', 'jbics.thcodecraft.com')
DOCS = os.path.join(ROOT, 'tools', 'hostatom')
OUT = os.path.join(ROOT, 'deploy-hostatom')
APP = os.path.join(OUT, 'rambhai-exhibition')

VERSION = open(os.path.join(WIN, 'public', 'version.txt'), encoding='utf-8').read().strip()


def copytree(src, dst, skip_dirs=(), skip_ext=('.bak',)):
    for cur, dirs, files in os.walk(src):
        rel = os.path.relpath(cur, src)
        dirs[:] = [d for d in dirs if os.path.normpath(os.path.join(rel, d)) not in skip_dirs]
        os.makedirs(os.path.join(dst, rel), exist_ok=True)
        for f in files:
            if f.endswith(skip_ext):
                continue
            shutil.copy2(os.path.join(cur, f), os.path.join(dst, rel, f))


def main():
    if os.path.exists(APP):
        shutil.rmtree(APP)
    os.makedirs(APP)

    # โค้ดฝั่งเซิร์ฟเวอร์ + หน้าเว็บ (ชุดเดียวกับ Windows) — ไม่เอา public/uploads ที่เป็นไฟล์ของผู้ดูแล
    copytree(os.path.join(WIN, 'dist'), os.path.join(APP, 'dist'))
    copytree(os.path.join(WIN, 'public'), os.path.join(APP, 'public'), skip_dirs={'uploads'})
    for d in ('install-ui', 'assets', 'knowledge'):
        copytree(os.path.join(WIN, d), os.path.join(APP, d))
    for f in ('package.json', 'package-lock.json'):
        shutil.copy2(os.path.join(WIN, f), os.path.join(APP, f))

    # ไลบรารีที่ทดสอบแล้วบน Plesk (v66) — รายการและเวอร์ชันตรงกับ package.json ปัจจุบัน ไม่มีโมดูลเนทีฟ
    copytree(os.path.join(PLESK_V66, 'node_modules'), os.path.join(APP, 'node_modules'), skip_ext=())

    # ไฟล์เฉพาะ Plesk / Host ATOM
    for f in ('app.js', '.htaccess', 'env.example'):
        shutil.copy2(os.path.join(DOCS, f), os.path.join(APP, '.env.example' if f == 'env.example' else f))
    shutil.copy2(os.path.join(DOCS, 'public.htaccess'), os.path.join(APP, 'public', '.htaccess'))
    os.makedirs(os.path.join(APP, 'knowledge-sources'), exist_ok=True)
    shutil.copy2(os.path.join(DOCS, 'knowledge-sources-readme.txt'), os.path.join(APP, 'knowledge-sources', 'อ่านก่อน.txt.readme'))
    os.makedirs(os.path.join(APP, 'tmp'), exist_ok=True)
    open(os.path.join(APP, 'tmp', '.keep'), 'w').close()
    os.makedirs(os.path.join(APP, 'public', 'uploads'), exist_ok=True)
    open(os.path.join(APP, 'public', 'uploads', '.keep'), 'w').close()

    guide = os.path.join(DOCS, 'อ่านก่อน-HostATOM.txt')
    shutil.copy2(guide, os.path.join(OUT, 'อ่านก่อน-HostATOM.txt'))
    shutil.copy2(guide, os.path.join(APP, 'อ่านก่อน-HostATOM.txt'))
    # สคริปต์อัปเดตคลิกเดียว (ส่งไฟล์ที่เปลี่ยนผ่าน FTP) — อยู่ข้างโฟลเดอร์แอป ไม่อยู่ในซิป
    for f in os.listdir(os.path.join(DOCS, 'deploy')):
        shutil.copy2(os.path.join(DOCS, 'deploy', f), os.path.join(OUT, f))

    # ---- ซิปไฟล์เดียว (ข้อมูลปัจจุบันครบชุด) ----
    # ใช้ได้ทั้งติดตั้งครั้งแรกและอัปเดตทับของเดิม: มีไลบรารีครบ ไม่มี .env และไม่มีไฟล์ที่ผู้ดูแลอัปโหลด
    # (public/uploads, knowledge-sources มีแค่ไฟล์ว่าง/คำอธิบาย จึงไม่ทับข้อมูลบนเซิร์ฟเวอร์)
    tag = VERSION
    old_dir = os.path.join(OUT, '_เก่า')
    for f in os.listdir(OUT):
        if f.startswith('rambhai-hostatom-') and f.endswith('.zip'):
            os.makedirs(old_dir, exist_ok=True)
            shutil.move(os.path.join(OUT, f), os.path.join(old_dir, f))
    path = os.path.join(OUT, f'rambhai-hostatom-{tag}.zip')
    n = 0
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for cur, dirs, files in os.walk(APP):
            for f in files:
                full_path = os.path.join(cur, f)
                arc = os.path.relpath(full_path, APP).replace(os.sep, '/')
                if arc == '.env':  # ไม่แนบค่าตั้งค่าจริงเด็ดขาด
                    continue
                if arc.startswith(('public/uploads/', 'knowledge-sources/')) and not f.startswith(('.keep', 'อ่านก่อน')):
                    continue
                z.write(full_path, arc)
                n += 1
    out = sys.stdout
    out.reconfigure(encoding='utf-8')
    print(f'version {tag}')
    print(f'{n} files  {os.path.getsize(path) / 1e6:.1f} MB  {path}')


if __name__ == '__main__':
    main()
