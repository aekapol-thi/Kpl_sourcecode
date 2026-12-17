// โฟลเดอร์ย่อยของเว็บ (เช่น /kpl) = ส่วนหน้า /install ใน URL ปัจจุบัน
const PREFIX = location.pathname.replace(/[/]install([/].*)?$/, '');
const API = PREFIX + '/api/install';
const state = { db: null, step: 1, reinstall: false, token: null };

async function api(path, opts) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) headers['X-Reinstall-Token'] = state.token;
  const res = await fetch(API + path, {
    method: opts?.method || 'GET',
    headers,
    body: opts?.body ? JSON.stringify(opts.body) : undefined,
  });
  const json = await res.json();
  if (!json.success) throw new Error(json.error?.message || 'เกิดข้อผิดพลาด');
  return json.data;
}

function setStep(n) {
  state.step = n;
  document.getElementById('steps').style.display = '';
  document.querySelectorAll('.step-dot').forEach((el) => {
    const s = Number(el.dataset.step);
    el.classList.toggle('is-active', s === n);
    el.classList.toggle('is-done', s < n);
  });
}

function alertBox(type, msg) {
  return `<div class="alert alert-${type}">${msg}</div>`;
}

async function init() {
  try {
    const status = await api('/status');
    if (status.installed && !status.reinstallAllowed) return renderAlreadyInstalled();
    state.reinstall = Boolean(status.installed);
    renderDbStep();
  } catch (err) {
    renderDbStep(); // เช็คสถานะไม่ได้ (เช่นครั้งแรกยังไม่มี .env) — ให้เริ่มขั้นตอนติดตั้งได้เลย
  }
}

/** ระบบติดตั้งแล้ว — อัปเดตข้อมูล (ไม่ลบอะไร) หรือติดตั้งใหม่ทั้งหมด โดยยืนยันตัวตนด้วยบัญชี Superadmin */
function renderAlreadyInstalled() {
  document.getElementById('steps').style.display = 'none';
  document.getElementById('body').innerHTML = `
    <div class="center" style="padding-bottom:1rem;">
      <div class="icon-big">✅</div>
      <h2 style="margin:0 0 0.5rem;">ระบบติดตั้งเรียบร้อยแล้ว</h2>
      <p style="color:var(--text-dim); margin:0;">ข้อมูลนิทรรศการจะอัปเดตให้อัตโนมัติทุกครั้งที่กด Restart App ใน Plesk<br/>หรือกดปุ่มด้านล่างเพื่ออัปเดตทันที</p>
    </div>
    <div id="msg"></div>
    <div class="section-title">ยืนยันตัวตน Superadmin</div>
    <div class="field"><label>อีเมล Superadmin</label><input id="r-email" type="email" /></div>
    <div class="field"><label>รหัสผ่าน Superadmin</label><input id="r-pass" type="password" /></div>

    <div class="section-title">อัปเดตข้อมูล (ไม่ต้องติดตั้งใหม่)</div>
    <p class="hint" style="margin-top:0">อัปเดตโครงสร้างฐานข้อมูลและเนื้อหานิทรรศการเป็นชุดล่าสุดที่อัปโหลดไว้ — บัญชี Superadmin, Knowledge Base และสถิติยังอยู่ครบ</p>
    <label class="check"><input type="checkbox" id="f-force" /> <span>แทนที่เนื้อหานิทรรศการทั้งหมดอีกครั้ง<br/><small>ใช้เมื่อข้อมูลในระบบดูไม่ตรงกับไฟล์ล่าสุด</small></span></label>
    <div class="btn-row">
      <span></span>
      <button class="btn btn-primary" id="btn-sync">อัปเดตข้อมูลตอนนี้</button>
    </div>

    <div class="section-title">ติดตั้งใหม่ทั้งหมด</div>
    <p class="hint" style="margin-top:0">ตั้งค่าฐานข้อมูลใหม่ / สร้าง Superadmin ใหม่ / ล้างข้อมูลเดิม</p>
    <p class="hint">ลืมรหัสผ่าน? สร้างไฟล์เปล่าชื่อ <b>reinstall.flag</b> ในโฟลเดอร์เว็บไซต์ผ่าน FTP แล้วรีเฟรชหน้านี้</p>
    <div class="btn-row">
      <span></span>
      <button class="btn" id="btn-reinstall">ติดตั้งใหม่ทั้งหมด →</button>
    </div>
  `;

  const creds = () => {
    const email = document.getElementById('r-email').value.trim();
    const password = document.getElementById('r-pass').value;
    if (!email || !password) {
      document.getElementById('msg').innerHTML = alertBox('error', 'กรุณากรอกอีเมลและรหัสผ่าน Superadmin');
      document.getElementById('r-email').focus();
      return null;
    }
    return { email, password };
  };

  document.getElementById('btn-sync').addEventListener('click', async () => {
    const c = creds();
    if (!c) return;
    const btn = document.getElementById('btn-sync');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> กำลังอัปเดต...';
    try {
      const force = document.getElementById('f-force').checked;
      const report = await api('/sync-content', { method: 'POST', body: { ...c, force } });
      const lines = [];
      if (report.migrations.length) lines.push(`อัปเดตโครงสร้างฐานข้อมูล ${report.migrations.length} รายการ`);
      report.updated.forEach((u) => lines.push(`อัปเดตเนื้อหา "${u.slug}" เป็นเวอร์ชัน ${u.to}`));
      if (!lines.length) lines.push('ข้อมูลเป็นเวอร์ชันล่าสุดอยู่แล้ว ไม่มีอะไรต้องอัปเดต');
      document.getElementById('msg').innerHTML = alertBox('success', lines.join('<br/>') + '<br/><a href="'+PREFIX+'/" style="color:inherit">← กลับหน้าเว็บไซต์</a>');
    } catch (err) {
      document.getElementById('msg').innerHTML = alertBox('error', err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'อัปเดตข้อมูลตอนนี้';
    }
  });

  document.getElementById('btn-reinstall').addEventListener('click', async () => {
    const c = creds();
    if (!c) return;
    const btn = document.getElementById('btn-reinstall');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> กำลังตรวจสอบ...';
    try {
      const { token } = await api('/reinstall-auth', { method: 'POST', body: c });
      state.token = token;
      state.reinstall = true;
      renderDbStep();
    } catch (err) {
      document.getElementById('msg').innerHTML = alertBox('error', err.message);
      btn.disabled = false;
      btn.textContent = 'ติดตั้งใหม่ทั้งหมด →';
    }
  });
}

function renderDbStep() {
  setStep(1);
  const prev = state.db || {};
  document.getElementById('body').innerHTML = `
    <div id="msg">${state.reinstall ? alertBox('error', 'โหมดติดตั้งใหม่ — ขั้นตอนถัดไปเลือกได้ว่าจะล้างข้อมูลเดิมทั้งหมดหรือไม่') : ''}</div>
    <div class="section-title">ข้อมูลฐานข้อมูล MySQL</div>
    <p class="hint" style="margin-bottom:1rem;">หาได้จาก Plesk → Databases (ต้องสร้าง database และ user ไว้ล่วงหน้าแล้ว)</p>
    <div class="field-row">
      <div class="field"><label>Host</label><input id="f-host" value="${prev.host || 'localhost'}" /></div>
      <div class="field"><label>Port</label><input id="f-port" value="${prev.port || 3306}" /></div>
    </div>
    <div class="field"><label>ชื่อฐานข้อมูล (Database Name)</label><input id="f-name" value="${prev.database || ''}" placeholder="jbics_db" /></div>
    <div class="field"><label>ผู้ใช้ (Username)</label><input id="f-user" value="${prev.user || ''}" placeholder="jbics_user" /></div>
    <div class="field"><label>รหัสผ่าน (Password)</label><input id="f-pass" type="password" /></div>
    <div class="btn-row">
      <span></span>
      <button class="btn btn-primary" id="btn-test">ทดสอบการเชื่อมต่อ →</button>
    </div>
  `;

  document.getElementById('btn-test').addEventListener('click', async () => {
    const btn = document.getElementById('btn-test');
    const db = {
      host: document.getElementById('f-host').value.trim(),
      port: Number(document.getElementById('f-port').value.trim() || 3306),
      database: document.getElementById('f-name').value.trim(),
      user: document.getElementById('f-user').value.trim(),
      password: document.getElementById('f-pass').value,
    };
    if (!db.host || !db.database || !db.user) {
      document.getElementById('msg').innerHTML = alertBox('error', 'กรุณากรอก Host, ชื่อฐานข้อมูล และ Username ให้ครบ');
      return;
    }
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> กำลังทดสอบ...';
    try {
      await api('/test-db', { method: 'POST', body: db });
      state.db = db;
      renderAdminStep();
    } catch (err) {
      document.getElementById('msg').innerHTML = alertBox('error', err.message);
      btn.disabled = false;
      btn.textContent = 'ทดสอบการเชื่อมต่อ →';
    }
  });
}

function renderAdminStep() {
  setStep(2);
  document.getElementById('body').innerHTML = `
    <div id="msg"></div>
    <div class="section-title">บัญชีผู้ดูแลระบบ (Superadmin)</div>
    <div class="field"><label>อีเมล</label><input id="f-email" type="email" placeholder="admin@yourdomain.com" /></div>
    <div class="field"><label>ชื่อที่แสดง</label><input id="f-display" placeholder="Administrator" /></div>
    <div class="field"><label>รหัสผ่าน</label><input id="f-pw1" type="password" /></div>
    <div class="field"><label>ยืนยันรหัสผ่าน</label><input id="f-pw2" type="password" /></div>
    <p class="hint">อย่างน้อย 8 ตัวอักษร มีทั้งตัวอักษรและตัวเลข</p>

    <div class="section-title">ข้อมูลในระบบ</div>
    <label class="check">
      <input type="checkbox" id="f-wipe" ${state.reinstall ? 'checked' : ''} />
      <span><b>ล้างข้อมูลเดิมทั้งหมด</b> — ลบตารางของระบบนี้แล้วสร้างใหม่ (นิทรรศการ แชท Knowledge Base บัญชีผู้ใช้)<br/>
      <small>ตารางของเว็บอื่นในฐานข้อมูลเดียวกันจะไม่ถูกแตะ</small></span>
    </label>
    <label class="check">
      <input type="checkbox" id="f-seed" checked />
      <span><b>ใส่ข้อมูลตัวอย่าง</b> — 3 ห้อง 4 ชิ้นงาน 1 ทัวร์ (ลบ/แก้ทีหลังได้)</span>
    </label>

    <button type="button" class="optional-toggle" id="toggle-optional">▸ ตั้งค่าเพิ่มเติม (โดเมนที่อนุญาต, BytePlus AI) — ไม่บังคับ</button>
    <div id="optional-fields" style="display:none;">
      <div class="field"><label>โดเมนที่อนุญาตให้เรียก API (CORS, คั่นด้วยจุลภาค)</label><input id="f-cors" placeholder="https://yourdomain.com" /></div>
      <div class="section-title">BytePlus AI (ผู้ช่วยแชท) — ใส่ทีหลังได้</div>
      <div class="field"><label>API URL</label><input id="f-bp-url" placeholder="https://ark.ap-southeast.bytepluses.com/api/v3/chat/completions" /></div>
      <div class="field"><label>API Key</label><input id="f-bp-key" type="password" /></div>
      <div class="field"><label>Model</label><input id="f-bp-model" /></div>
    </div>

    <div class="btn-row">
      <button class="btn" id="btn-back">← ย้อนกลับ</button>
      <button class="btn btn-primary" id="btn-finish">${state.reinstall ? 'ติดตั้งใหม่' : 'ติดตั้งระบบ'}</button>
    </div>
  `;

  document.getElementById('toggle-optional').addEventListener('click', (e) => {
    const box = document.getElementById('optional-fields');
    const show = box.style.display === 'none';
    box.style.display = show ? 'block' : 'none';
    e.target.textContent = (show ? '▾' : '▸') + ' ตั้งค่าเพิ่มเติม (โดเมนที่อนุญาต, BytePlus AI) — ไม่บังคับ';
  });

  document.getElementById('btn-back').addEventListener('click', renderDbStep);

  document.getElementById('btn-finish').addEventListener('click', async () => {
    const email = document.getElementById('f-email').value.trim();
    const pw1 = document.getElementById('f-pw1').value;
    const pw2 = document.getElementById('f-pw2').value;
    const wipeData = document.getElementById('f-wipe').checked;
    const seedSample = document.getElementById('f-seed').checked;
    const msg = document.getElementById('msg');

    if (!email || !pw1) return (msg.innerHTML = alertBox('error', 'กรุณากรอกอีเมลและรหัสผ่าน'));
    if (pw1 !== pw2) return (msg.innerHTML = alertBox('error', 'รหัสผ่านทั้งสองช่องไม่ตรงกัน'));
    if (wipeData && !confirm('ยืนยันล้างข้อมูลเดิมทั้งหมดของระบบนี้? การกระทำนี้ย้อนกลับไม่ได้')) return;

    const btn = document.getElementById('btn-finish');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> กำลังติดตั้ง...';

    const payload = {
      db: state.db,
      superadmin: { email, password: pw1, displayName: document.getElementById('f-display').value.trim() },
      corsOrigins: document.getElementById('f-cors').value.trim() || undefined,
      byteplus: {
        apiUrl: document.getElementById('f-bp-url').value.trim() || undefined,
        apiKey: document.getElementById('f-bp-key').value.trim() || undefined,
        model: document.getElementById('f-bp-model').value.trim() || undefined,
      },
      wipeData,
      seedSample,
    };

    try {
      const result = await api('/finish', { method: 'POST', body: payload });
      state.token = null;
      renderDone(result.message);
    } catch (err) {
      msg.innerHTML = alertBox('error', err.message);
      btn.disabled = false;
      btn.textContent = state.reinstall ? 'ติดตั้งใหม่' : 'ติดตั้งระบบ';
    }
  });
}

function renderDone(message) {
  setStep(3);
  document.getElementById('body').innerHTML = `
    <div class="center">
      <div class="icon-big">🎉</div>
      <h2 style="margin:0 0 0.5rem;">ติดตั้งสำเร็จ!</h2>
      <p style="color:var(--text-dim); line-height:1.6;">${message}</p>
    </div>
  `;
}

init();
