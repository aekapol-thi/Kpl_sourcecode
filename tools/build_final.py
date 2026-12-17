# อัปเดต deploy/Final Version ให้ตรงกับรุ่นปัจจุบัน — รันหลัง tools/build_hostatom.py
# ซิงก์เฉพาะ 5 โฟลเดอร์ย่อยด้านล่าง (ลบไฟล์เก่าที่ค้างในนั้น) ไฟล์อื่นที่วางไว้ใน Final Version ไม่ถูกแตะ
import filecmp
import os
import shutil

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
final = os.path.join(root, 'deploy', 'Final Version')

# (ต้นทาง, ปลายทาง, โฟลเดอร์ที่ไม่คัดลอก)
PARTS = [
    ('deploy-hostatom/rambhai-exhibition', '1-HostATOM', set()),
    ('frontend', '2-Source-WindowsServer/frontend', {'node_modules', 'dist'}),
    ('deploy-windows', '2-Source-WindowsServer/deploy-windows', {'node_modules'}),
    ('tools', '2-Source-WindowsServer/tools', {'__pycache__'}),
    ('dev-mock', '2-Source-WindowsServer/dev-mock', {'node_modules'}),
]


def secret_or_temp(name):
    return name == '.env' or name == 'install-allow.txt' or name.endswith(('.bak', '.tsbuildinfo', '.pem', '.key'))


def files_under(base, skip_dirs):
    out = set()
    for current, dirs, names in os.walk(base):
        dirs[:] = [d for d in dirs if d not in skip_dirs]
        for name in names:
            if not secret_or_temp(name):
                out.add(os.path.relpath(os.path.join(current, name), base))
    return out


total_updated = total_removed = 0
for src_rel, dst_rel, skip in PARTS:
    src = os.path.join(root, src_rel)
    dst = os.path.join(final, dst_rel)
    if not os.path.isdir(src):
        raise SystemExit(f'ไม่พบโฟลเดอร์ต้นทาง: {src}')
    wanted = files_under(src, skip)
    updated = removed = 0
    for rel in wanted:
        a, b = os.path.join(src, rel), os.path.join(dst, rel)
        if os.path.isfile(b) and filecmp.cmp(a, b, shallow=False):
            continue
        os.makedirs(os.path.dirname(b), exist_ok=True)
        shutil.copy2(a, b)
        updated += 1
    for current, _, names in os.walk(dst):
        for name in names:
            path = os.path.join(current, name)
            if os.path.relpath(path, dst) not in wanted:
                os.remove(path)
                removed += 1
    total_updated += updated
    total_removed += removed
    print(f'{dst_rel}: {len(wanted)} files, {updated} updated, {removed} removed')
print(f'Final Version: {total_updated} updated, {total_removed} removed')
