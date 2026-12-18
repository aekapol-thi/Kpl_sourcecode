# สร้างชุดไฟล์หน้าเว็บสำหรับอัปโหลดแบบไม่ต้องแตก zip: deploy-updates/slides-public-v83/
# รันหลัง tools/build_hostatom.py · ลบไฟล์เก่าที่ค้างในโฟลเดอร์ปลายทางออก (เป็นผลลัพธ์จากการบิลด์ทั้งหมด)
import os, glob, shutil, filecmp, sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
base = os.path.join(root, 'deploy-hostatom', 'rambhai-exhibition', 'public')
out = os.path.join(root, 'deploy-updates', 'slides-public-v83')

files = ['index.html', 'sw.js', 'registerSW.js', 'manifest.webmanifest', 'version.txt', 'build.txt']
files += [os.path.basename(p) for p in glob.glob(os.path.join(base, 'workbox-*.js'))]
for d in ('assets', 'images/slides', 'videos/slides'):
    for r, _, fs in os.walk(os.path.join(base, d)):
        files += [os.path.relpath(os.path.join(r, f), base).replace(os.sep, '/') for f in fs]

changed = []
for f in files:
    src, dst = os.path.join(base, f), os.path.join(out, f)
    if os.path.isfile(dst) and filecmp.cmp(src, dst, shallow=False):
        continue
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(src, dst)
    changed.append(f)

stale = []
for r, _, fs in os.walk(out):
    for f in fs:
        rel = os.path.relpath(os.path.join(r, f), out).replace(os.sep, '/')
        if rel not in files:
            stale.append(rel)
if '--list' not in sys.argv:
    for f in stale:
        os.remove(os.path.join(out, f))
print(len(files), 'files,', len(changed), 'updated,', len(stale), 'stale')
for f in stale:
    print('  stale:', f)
