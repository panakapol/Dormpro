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
  await loadTrash();
})();
