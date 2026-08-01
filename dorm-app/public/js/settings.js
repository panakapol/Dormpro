async function loadSettingsForm() {
  const s = await Api.get('/settings');
  document.getElementById('s-dormName').value = s.dormName;
  document.getElementById('s-address').value = s.address;
  document.getElementById('s-waterRate').value = s.waterRate;
  document.getElementById('s-electricRate').value = s.electricRate;
  document.getElementById('s-graceDays').value = s.graceDays;
  document.getElementById('s-lateFeePerDay').value = s.lateFeePerDay;
  document.getElementById('s-contractAlertEnabled').checked = !!s.contractAlertEnabled;
  document.getElementById('s-contractAlertWebhookUrl').value = s.contractAlertWebhookUrl || '';
  document.getElementById('s-contractAlertDaysBefore').value = s.contractAlertDaysBefore || 15;
  document.getElementById('s-contractAlertTime').value = s.contractAlertTime || '09:00';
}

async function saveSettings() {
  const payload = {
    dormName: document.getElementById('s-dormName').value.trim(),
    address: document.getElementById('s-address').value.trim(),
    waterRate: Number(document.getElementById('s-waterRate').value || 0),
    electricRate: Number(document.getElementById('s-electricRate').value || 0),
    graceDays: Number(document.getElementById('s-graceDays').value || 0),
    lateFeePerDay: Number(document.getElementById('s-lateFeePerDay').value || 0),
    contractAlertEnabled: document.getElementById('s-contractAlertEnabled').checked,
    contractAlertWebhookUrl: document.getElementById('s-contractAlertWebhookUrl').value.trim(),
    contractAlertDaysBefore: Number(document.getElementById('s-contractAlertDaysBefore').value || 15),
    contractAlertTime: document.getElementById('s-contractAlertTime').value || '09:00',
    onboarded: true
  };
  if (!payload.dormName) return toast('กรุณาระบุชื่อหอพัก', 'error');
  if (payload.contractAlertEnabled && !payload.contractAlertWebhookUrl) {
    return toast('กรุณากรอก Discord webhook URL ก่อนเปิดใช้งานแจ้งเตือนอัตโนมัติ', 'error');
  }
  try {
    await Api.put('/settings', payload);
    toast('บันทึกการตั้งค่าเรียบร้อย');
    renderNav('settings'); // อัปเดตชื่อหอพักบนแถบเมนู
  } catch (e) { toast(e.message, 'error'); }
}

// ---------- แจ้งเตือนสัญญาใกล้หมดอายุ (Discord) ----------

async function testContractWebhook() {
  const webhookUrl = document.getElementById('s-contractAlertWebhookUrl').value.trim();
  if (!webhookUrl) return toast('กรุณากรอก Discord webhook URL ก่อนทดสอบ', 'error');
  try {
    await Api.post('/settings/test-webhook', { webhookUrl });
    toast('ส่งข้อความทดสอบเรียบร้อย ไปเช็คในช่อง Discord ได้เลย ✅');
  } catch (e) { toast(e.message, 'error'); }
}

async function sendContractAlertNow() {
  try {
    // บันทึก webhook URL ปัจจุบันในฟอร์มก่อน เผื่อยังไม่ได้กดบันทึก
    await saveSettings();
    const result = await Api.post('/settings/send-contract-alert-now', {});
    if (result.sent) {
      toast(`ส่งแจ้งเตือนเรียบร้อย (${result.count} ห้อง)`);
    } else {
      toast(result.message || 'ไม่มีอะไรต้องแจ้งเตือน', 'error');
    }
  } catch (e) { toast(e.message, 'error'); }
}

// ---------- ชั้นและห้องพัก (แก้ไขแล้วบันทึกทันทีต่อรายการ) ----------

async function loadFloorEditor() {
  const floors = await Api.get('/floors');
  const rooms = await Api.get('/rooms');
  const el = document.getElementById('floor-editor-list');

  if (!floors.length) {
    el.innerHTML = `<div class="empty" style="padding:20px;"><div class="ic">🏗️</div>ยังไม่มีชั้น กด "+ เพิ่มชั้น" เพื่อเริ่มต้น</div>`;
    return;
  }

  el.innerHTML = floors.map((f) => {
    const floorRooms = rooms.filter((r) => r.floorId === f.id);
    const rows = floorRooms.map((r) => `
      <div class="room-row">
        <input value="${r.roomNumber}" onchange="onRoomFieldChange('${r.id}','roomNumber',this.value)">
        <select onchange="onRoomFieldChange('${r.id}','roomType',this.value)">
          <option value="air" ${r.roomType !== 'fan' ? 'selected' : ''}>ห้องแอร์</option>
          <option value="fan" ${r.roomType === 'fan' ? 'selected' : ''}>ห้องพัดลม</option>
        </select>
        <select onchange="onRoomFieldChange('${r.id}','bedType',this.value)">
          <option value="single" ${r.bedType !== 'double' ? 'selected' : ''}>เตียงเดี่ยว</option>
          <option value="double" ${r.bedType === 'double' ? 'selected' : ''}>เตียงคู่</option>
        </select>
        <input type="number" min="0" value="${r.rent}" onchange="onRoomFieldChange('${r.id}','rent',this.value)">
        <button class="btn btn-icon btn-danger" onclick="removeRoomInline('${r.id}')">✕</button>
      </div>`).join('');

    return `
      <div class="floor-editor">
        <div class="floor-editor-head">
          <input value="${f.name}" style="max-width:220px; font-weight:700;" onchange="onFloorNameChange('${f.id}',this.value)">
          <div class="flex gap-8">
            <button class="btn btn-sm btn-primary" onclick="addRoomInline('${f.id}')">+ เพิ่มห้อง</button>
            <button class="btn btn-icon btn-danger" onclick="removeFloorInline('${f.id}')">✕</button>
          </div>
        </div>
        <div class="room-row-head"><span>ชื่อห้อง</span><span>ประเภท</span><span>เตียง</span><span>ราคา/เดือน</span><span></span></div>
        ${rows || '<p style="margin:0;">ยังไม่มีห้องในชั้นนี้</p>'}
      </div>`;
  }).join('');
}

async function addFloorInline() {
  try {
    await Api.post('/floors', { name: 'ชั้นใหม่' });
    toast('เพิ่มชั้นเรียบร้อย');
    await loadFloorEditor();
  } catch (e) { toast(e.message, 'error'); }
}

async function onFloorNameChange(id, name) {
  try {
    await Api.put('/floors/' + id, { name });
    toast('บันทึกชื่อชั้นเรียบร้อย');
  } catch (e) { toast(e.message, 'error'); await loadFloorEditor(); }
}

async function removeFloorInline(id) {
  if (!(await confirmDialog('ลบชั้นนี้? (ลบไม่ได้ถ้ายังมีห้องอยู่ในชั้น)'))) return;
  try {
    await Api.del('/floors/' + id);
    toast('ลบชั้นเรียบร้อย');
    await loadFloorEditor();
  } catch (e) { toast(e.message, 'error'); }
}

async function addRoomInline(floorId) {
  try {
    await Api.post('/rooms', { floorId, roomNumber: '???', rent: 0, roomType: 'air', bedType: 'single' });
    toast('เพิ่มห้องเรียบร้อย — แก้ไขเลขห้องและราคาได้เลย');
    await loadFloorEditor();
    await loadSidebarStats();
  } catch (e) { toast(e.message, 'error'); }
}

async function onRoomFieldChange(id, field, value) {
  try {
    await Api.put('/rooms/' + id, { [field]: value });
    toast('บันทึกเรียบร้อย');
  } catch (e) { toast(e.message, 'error'); await loadFloorEditor(); }
}

async function removeRoomInline(id) {
  if (!(await confirmDialog('ลบห้องนี้? การลบไม่สามารถย้อนกลับได้'))) return;
  try {
    await Api.del('/rooms/' + id);
    toast('ลบห้องเรียบร้อย');
    await loadFloorEditor();
    await loadSidebarStats();
  } catch (e) { toast(e.message, 'error'); }
}

// ---------- ฟีดแบ็คถึงผู้พัฒนา (ส่งเข้า Discord ผ่าน backend) ----------

async function sendFeedback() {
  const nameEl = document.getElementById('fb-name');
  const msgEl = document.getElementById('fb-message');
  const name = nameEl.value.trim();
  const message = msgEl.value.trim();

  if (!message) return toast('กรุณาระบุปัญหาที่พบ', 'error');

  try {
    await Api.post('/feedback', { name, message });
    toast('ส่งฟีดแบ็คเรียบร้อย ขอบคุณครับ 🙏');
    nameEl.value = '';
    msgEl.value = '';
  } catch (e) { toast(e.message, 'error'); }
}

async function saveAllSettings() {
  await saveSettings();
  toast('บันทึกและเริ่มใช้งานเรียบร้อย');
  setTimeout(() => { window.location.href = 'dashboard.html'; }, 600);
}

async function exportBackup() {
  try {
    const [settings, floors, rooms, tenants, payments, expenses] = await Promise.all([
      Api.get('/settings'), Api.get('/floors'), Api.get('/rooms'),
      Api.get('/tenants?status='), Api.get('/payments'), Api.get('/expenses')
    ]);
    const backup = { exportedAt: new Date().toISOString(), settings, floors, rooms, tenants, payments, expenses };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dormpro-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('ดาวน์โหลดข้อมูลสำรองเรียบร้อย');
  } catch (e) { toast(e.message, 'error'); }
}

const TRASH_TYPE_LABEL = { floor: 'ชั้น', room: 'ห้อง', tenant: 'ผู้เช่า', payment: 'บิล', expense: 'ค่าใช้จ่าย', full_backup: '🗄️ ข้อมูลทั้งหมด' };

async function loadTrash() {
  const items = await Api.get('/trash');
  const el = document.getElementById('trash-list');
  if (!items.length) {
    el.innerHTML = `<div class="empty" style="padding:20px;"><div class="ic">🗑️</div>ถังขยะว่างเปล่า</div>`;
    return;
  }
  el.innerHTML = items.map((t) => {
    const isFull = t.type === 'full_backup';
    return `
    <div class="flex" style="justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid var(--border); ${isFull ? 'background:var(--danger-bg); border-radius:10px; padding:12px 10px;' : ''}">
      <div>
        <span class="badge ${isFull ? 'badge-danger' : 'badge-muted'}">${TRASH_TYPE_LABEL[t.type] || t.type}</span>
        <b style="margin-left:6px;">${t.label}</b>
        <div class="text-muted" style="font-size:12px;">ลบเมื่อ ${fmtDate(t.deletedAt)} · เหลือเวลากู้คืนอีก ${t.daysLeft} วัน</div>
      </div>
      <div class="flex gap-8">
        <button class="btn btn-sm btn-primary" onclick="restoreTrashItem('${t.id}','${t.type}')">กู้คืน</button>
        <button class="btn btn-sm btn-danger" onclick="purgeTrashItem('${t.id}')">ลบถาวร</button>
      </div>
    </div>`;
  }).join('');
}

async function restoreTrashItem(id, type) {
  const message = type === 'full_backup'
    ? 'ต้องการกู้คืนข้อมูลทั้งหมดใช่หรือไม่? ข้อมูลปัจจุบันทั้งหมด (ชั้น ห้อง ผู้เช่า บิล และรายจ่าย) จะถูกแทนที่ด้วยข้อมูลชุดนี้ทันที'
    : 'ต้องการกู้คืนรายการนี้ใช่หรือไม่?';
  if (!(await confirmDialog(message))) return;
  try {
    await Api.post(`/trash/${id}/restore`, {});
    toast('กู้คืนข้อมูลเรียบร้อย');
    if (type === 'full_backup') {
      setTimeout(() => { window.location.href = 'dashboard.html'; }, 800);
      return;
    }
    await loadTrash();
  } catch (e) { toast(e.message, 'error'); }
}

async function purgeTrashItem(id) {
  if (!(await confirmDialog('ลบถาวรทันที? จะไม่สามารถกู้คืนได้อีก'))) return;
  try {
    await Api.del(`/trash/${id}`);
    toast('ลบถาวรเรียบร้อย');
    await loadTrash();
  } catch (e) { toast(e.message, 'error'); }
}

async function resetSystem() {
  const confirmed = await confirmDialog('ต้องการลบข้อมูลทั้งหมดใช่หรือไม่? (ชั้น ห้อง ผู้เช่า บิล และรายจ่าย) — ข้อมูลชุดนี้จะถูกเก็บไว้ในถังขยะ กู้คืนได้ภายใน 7 วัน');
  if (!confirmed) return;
  try {
    await Api.post('/system/reset', {});
    toast('ลบข้อมูลทั้งหมดเรียบร้อย (กู้คืนได้ภายใน 7 วันจากถังขยะ) กำลังเริ่มตั้งค่าใหม่...');
    setTimeout(() => { window.location.href = 'index.html'; }, 1200);
  } catch (e) { toast(e.message, 'error'); }
}

(async function init() {
  renderNav('settings');
  initThemeSwitch('theme-switch');
  await loadSettingsForm();
  await loadFloorEditor();
  await loadTrash();
})();
