async function loadSettingsForm() {
  const s = await Api.get('/settings');
  document.getElementById('s-dormName').value = s.dormName;
  document.getElementById('s-address').value = s.address;
  document.getElementById('s-waterRate').value = s.waterRate;
  document.getElementById('s-electricRate').value = s.electricRate;
  document.getElementById('s-graceDays').value = s.graceDays;
  document.getElementById('s-lateFeePerDay').value = s.lateFeePerDay;
}

async function saveSettings() {
  const payload = {
    dormName: document.getElementById('s-dormName').value.trim(),
    address: document.getElementById('s-address').value.trim(),
    waterRate: Number(document.getElementById('s-waterRate').value || 0),
    electricRate: Number(document.getElementById('s-electricRate').value || 0),
    graceDays: Number(document.getElementById('s-graceDays').value || 0),
    lateFeePerDay: Number(document.getElementById('s-lateFeePerDay').value || 0),
    onboarded: true
  };
  if (!payload.dormName) return toast('กรุณาระบุชื่อหอพัก', 'error');
  try {
    await Api.put('/settings', payload);
    toast('บันทึกการตั้งค่าเรียบร้อย');
    renderNav('settings'); // อัปเดตชื่อหอพักบนแถบเมนู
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
    const [settings, floors, rooms, tenants, payments] = await Promise.all([
      Api.get('/settings'), Api.get('/floors'), Api.get('/rooms'),
      Api.get('/tenants?status='), Api.get('/payments')
    ]);
    const backup = { exportedAt: new Date().toISOString(), settings, floors, rooms, tenants, payments };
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

const TRASH_TYPE_LABEL = { floor: 'ชั้น', room: 'ห้อง', tenant: 'ผู้เช่า', payment: 'บิล' };

async function loadTrash() {
  const items = await Api.get('/trash');
  const el = document.getElementById('trash-list');
  if (!items.length) {
    el.innerHTML = `<div class="empty" style="padding:20px;"><div class="ic">🗑️</div>ถังขยะว่างเปล่า</div>`;
    return;
  }
  el.innerHTML = items.map((t) => `
    <div class="flex" style="justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid var(--border);">
      <div>
        <span class="badge badge-muted">${TRASH_TYPE_LABEL[t.type] || t.type}</span>
        <b style="margin-left:6px;">${t.label}</b>
        <div class="text-muted" style="font-size:12px;">ลบเมื่อ ${fmtDate(t.deletedAt)} · เหลือเวลากู้คืนอีก ${t.daysLeft} วัน</div>
      </div>
      <div class="flex gap-8">
        <button class="btn btn-sm btn-primary" onclick="restoreTrashItem('${t.id}')">กู้คืน</button>
        <button class="btn btn-sm btn-danger" onclick="purgeTrashItem('${t.id}')">ลบถาวร</button>
      </div>
    </div>
  `).join('');
}

async function restoreTrashItem(id) {
  try {
    await Api.post(`/trash/${id}/restore`, {});
    toast('กู้คืนข้อมูลเรียบร้อย');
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
  const step1 = await confirmDialog('ต้องการรีเซ็ตระบบทั้งหมดใช่หรือไม่? ข้อมูลชั้น ห้อง ผู้เช่า บิล และถังขยะ จะถูกล้างทั้งหมด');
  if (!step1) return;
  const step2 = await confirmDialog('ยืนยันอีกครั้ง — การรีเซ็ตนี้ย้อนกลับไม่ได้ (กู้คืนจากถังขยะก็ไม่ได้เช่นกัน) ต้องการดำเนินการต่อจริงหรือไม่?');
  if (!step2) return;
  try {
    await Api.post('/system/reset', {});
    toast('รีเซ็ตระบบเรียบร้อย กำลังเริ่มตั้งค่าใหม่...');
    setTimeout(() => { window.location.href = 'index.html'; }, 1200);
  } catch (e) { toast(e.message, 'error'); }
}

(async function init() {
  renderNav('settings');
  await loadSettingsForm();
  await loadFloorEditor();
  await loadTrash();
})();
