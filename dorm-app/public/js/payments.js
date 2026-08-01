let settingsCache = {};
let activeTenants = [];

function statusBadge(status) {
  if (status === 'paid') return '<span class="badge badge-ok">จ่ายแล้ว</span>';
  if (status === 'overdue') return '<span class="badge badge-danger">เกินกำหนด</span>';
  return '<span class="badge badge-warn">รอชำระ</span>';
}

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

async function loadSettings() {
  settingsCache = await Api.get('/settings');
  document.getElementById('grace-days').textContent = settingsCache.graceDays;
  document.getElementById('late-fee').textContent = settingsCache.lateFeePerDay;
}

async function loadTenantFilterOptions() {
  const tenants = await Api.get('/tenants?status=active');
  activeTenants = tenants;
  const sel = document.getElementById('filter-tenant');
  sel.innerHTML = '<option value="">ผู้เช่าทั้งหมด</option>' + tenants.map((t) =>
    `<option value="${t.id}">${t.name} (ห้อง ${t.room ? t.room.roomNumber : '-'})</option>`).join('');

  const preselect = getQueryParam('tenantId');
  if (preselect) sel.value = preselect;

  const paySel = document.getElementById('pay-tenant');
  paySel.innerHTML = tenants.map((t) =>
    `<option value="${t.id}" data-rent="${t.rentAtSigning}">${t.name} — ห้อง ${t.room ? t.room.roomNumber : '-'}</option>`).join('')
    || '<option value="">— ไม่มีผู้เช่าที่กำลังเช่าอยู่ —</option>';
}

async function loadPayments() {
  const status = document.getElementById('filter-status').value;
  const tenantId = document.getElementById('filter-tenant').value;
  const month = document.getElementById('filter-month').value;

  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (tenantId) params.set('tenantId', tenantId);
  if (month) params.set('month', month);

  const payments = await Api.get('/payments?' + params.toString());
  const rowsEl = document.getElementById('payment-rows');
  const emptyEl = document.getElementById('payment-empty');

  if (!payments.length) {
    rowsEl.innerHTML = '';
    if (status === 'overdue' || status === 'unpaid') {
      emptyEl.innerHTML = `<div class="empty-ok">✅ ไม่มียอดค้างชำระ</div>`;
    } else {
      emptyEl.innerHTML = `<div class="empty"><div class="ic">🧾</div>ยังไม่มีบิลในรายการนี้</div>`;
    }
    return;
  }
  emptyEl.innerHTML = '';

  // แนบชื่อผู้เช่า/ห้อง
  const tenantMap = {};
  activeTenants.forEach((t) => tenantMap[t.id] = t);
  const allTenants = await Api.get('/tenants?status=');

  rowsEl.innerHTML = payments
    .sort((a, b) => (a.dueDate < b.dueDate ? 1 : -1))
    .map((p) => {
      const t = allTenants.find((x) => x.id === p.tenantId);
      const label = t ? `${t.name} <span class="text-muted" style="font-size:12px;">(ห้อง ${t.room ? t.room.roomNumber : '-'})</span>` : 'ไม่พบผู้เช่า';
      const lateNote = p.lateFee > 0 ? `<br><span class="text-muted" style="font-size:11.5px; color:var(--danger);">+ ค่าปรับ ${p.lateDays} วัน = ฿${fmtMoney(p.lateFee)}</span>` : '';
      return `
      <tr>
        <td>${label}</td>
        <td>${p.month}</td>
        <td><b>฿${fmtMoney(p.grandTotal)}</b>${lateNote}</td>
        <td>${fmtDate(p.dueDate)}</td>
        <td>${statusBadge(p.status)}</td>
        <td class="text-right">
          <div class="flex gap-8" style="justify-content:flex-end;">
            ${p.status !== 'paid' ? `<button class="btn btn-sm" onclick="editPayment('${p.id}')">แก้ไข</button>` : ''}
            ${p.status !== 'paid' ? `<button class="btn btn-sm" onclick="markPaid('${p.id}')">รับชำระ</button>` : ''}
            <a class="btn btn-sm" href="receipt.html?paymentId=${p.id}" target="_blank">พิมพ์ใบเสร็จ</a>
            <button class="btn btn-sm btn-danger" onclick="deletePayment('${p.id}')">ลบ</button>
          </div>
        </td>
      </tr>`;
    }).join('');
}

function clearMonthFilter() {
  document.getElementById('filter-month').value = '';
  loadPayments();
}

function onTenantChange() {
  const sel = document.getElementById('pay-tenant');
  const opt = sel.options[sel.selectedIndex];
  document.getElementById('pay-rent').value = opt ? (opt.dataset.rent || 0) : 0;
  loadLastMeterForTenant(opt ? opt.value : '');
}

async function loadLastMeterForTenant(tenantId) {
  let prevWater = 0, prevElectric = 0;
  if (tenantId) {
    try {
      const m = await Api.get('/payments/last-meter/' + tenantId);
      prevWater = m.prevWaterMeter || 0;
      prevElectric = m.prevElectricMeter || 0;
    } catch (e) { /* ถ้าดึงไม่สำเร็จ ใช้ 0 ไปก่อน แก้เองได้ */ }
  }
  document.getElementById('pay-water-prev').value = prevWater;
  document.getElementById('pay-water-curr').value = prevWater;
  document.getElementById('pay-electric-prev').value = prevElectric;
  document.getElementById('pay-electric-curr').value = prevElectric;
  recalcPreview();
}

function recalcPreview() {
  const rent = Number(document.getElementById('pay-rent').value || 0);
  const waterPrev = Number(document.getElementById('pay-water-prev').value || 0);
  const waterCurr = Number(document.getElementById('pay-water-curr').value || 0);
  const electricPrev = Number(document.getElementById('pay-electric-prev').value || 0);
  const electricCurr = Number(document.getElementById('pay-electric-curr').value || 0);
  const waterUnits = Math.max(0, waterCurr - waterPrev);
  const electricUnits = Math.max(0, electricCurr - electricPrev);
  document.getElementById('pay-water-units-display').textContent = waterUnits;
  document.getElementById('pay-electric-units-display').textContent = electricUnits;

  const water = waterUnits * (settingsCache.waterRate || 0);
  const electric = electricUnits * (settingsCache.electricRate || 0);
  const other = Number(document.getElementById('pay-other').value || 0);
  document.getElementById('pay-preview-total').textContent = '฿' + fmtMoney(rent + water + electric + other);
}

function openPaymentModal() {
  if (!activeTenants.length) return toast('ยังไม่มีผู้เช่าที่กำลังเช่าอยู่', 'error');
  document.getElementById('payment-modal-title').textContent = 'ออกบิลใหม่';
  document.getElementById('pay-submit-btn').textContent = 'สร้างบิล';
  document.getElementById('pay-id').value = '';
  document.getElementById('pay-tenant').disabled = false;
  const now = new Date();
  document.getElementById('pay-month').value = now.toISOString().slice(0, 7);
  const due = new Date(now.getFullYear(), now.getMonth(), 5).toISOString().slice(0, 10);
  document.getElementById('pay-due').value = due;
  document.getElementById('pay-other').value = 0;
  onTenantChange();
  document.getElementById('payment-modal').classList.add('open');
}

async function editPayment(id) {
  const p = await Api.get('/payments/' + id);
  const tenant = (await Api.get('/tenants?status=')).find((t) => t.id === p.tenantId);

  document.getElementById('payment-modal-title').textContent = 'แก้ไขบิล';
  document.getElementById('pay-submit-btn').textContent = 'บันทึกการแก้ไข';
  document.getElementById('pay-id').value = id;

  const sel = document.getElementById('pay-tenant');
  if (![...sel.options].some((o) => o.value === p.tenantId) && tenant) {
    sel.insertAdjacentHTML('afterbegin', `<option value="${tenant.id}" data-rent="${tenant.rentAtSigning}">${tenant.name} — ห้อง ${tenant.room ? tenant.room.roomNumber : '-'}</option>`);
  }
  sel.value = p.tenantId;
  sel.disabled = true; // แก้ไขบิลเดิม ไม่ให้เปลี่ยนผู้เช่า

  document.getElementById('pay-rent').value = p.rent;
  document.getElementById('pay-month').value = p.month;
  document.getElementById('pay-due').value = p.dueDate;
  document.getElementById('pay-water-prev').value = p.prevWaterMeter || 0;
  document.getElementById('pay-water-curr').value = p.currWaterMeter || 0;
  document.getElementById('pay-electric-prev').value = p.prevElectricMeter || 0;
  document.getElementById('pay-electric-curr').value = p.currElectricMeter || 0;
  document.getElementById('pay-other').value = p.other || 0;
  recalcPreview();
  document.getElementById('payment-modal').classList.add('open');
}

async function submitPayment() {
  const id = document.getElementById('pay-id').value;
  const tenantId = document.getElementById('pay-tenant').value;
  const month = document.getElementById('pay-month').value;
  const dueDate = document.getElementById('pay-due').value;
  const prevWaterMeter = document.getElementById('pay-water-prev').value;
  const currWaterMeter = document.getElementById('pay-water-curr').value;
  const prevElectricMeter = document.getElementById('pay-electric-prev').value;
  const currElectricMeter = document.getElementById('pay-electric-curr').value;
  const other = document.getElementById('pay-other').value;

  if (!tenantId || !month || !dueDate) return toast('กรุณากรอกข้อมูลให้ครบ', 'error');
  if (Number(currWaterMeter) < Number(prevWaterMeter) || Number(currElectricMeter) < Number(prevElectricMeter)) {
    return toast('เลขมิเตอร์เดือนนี้ต้องไม่น้อยกว่าเดือนก่อน', 'error');
  }

  const body = { tenantId, month, dueDate, prevWaterMeter, currWaterMeter, prevElectricMeter, currElectricMeter, other };

  try {
    if (id) {
      await Api.put('/payments/' + id, body);
      toast('บันทึกการแก้ไขบิลเรียบร้อย');
    } else {
      await Api.post('/payments', body);
      toast('สร้างบิลเรียบร้อย');
    }
    closeModal('payment-modal');
    await loadPayments();
  } catch (e) { toast(e.message, 'error'); }
}

function openBulkModal() {
  const now = new Date();
  document.getElementById('bulk-month').value = now.toISOString().slice(0, 7);
  const due = new Date(now.getFullYear(), now.getMonth(), 5).toISOString().slice(0, 10);
  document.getElementById('bulk-due').value = due;
  document.getElementById('bulk-modal').classList.add('open');
}

async function submitBulk() {
  const month = document.getElementById('bulk-month').value;
  const dueDate = document.getElementById('bulk-due').value;
  if (!month || !dueDate) return toast('กรุณากรอกข้อมูลให้ครบ', 'error');

  try {
    const result = await Api.post('/payments/bulk-generate', { month, dueDate });
    closeModal('bulk-modal');
    if (result.createdCount === 0) {
      toast('ผู้เช่าทุกคนมีบิลของเดือนนี้แล้ว ไม่มีอะไรต้องสร้างเพิ่ม');
    } else {
      toast(`สร้างบิลเรียบร้อย ${result.createdCount} ห้อง` + (result.skippedCount ? ` (ข้าม ${result.skippedCount} ห้องที่มีบิลอยู่แล้ว)` : ''));
    }
    await loadPayments();
  } catch (e) { toast(e.message, 'error'); }
}

async function markPaid(id) {
  if (!(await confirmDialog('ยืนยันว่าได้รับชำระเงินบิลนี้แล้ว?'))) return;
  try {
    await Api.put(`/payments/${id}/pay`, {});
    toast('บันทึกการรับชำระเรียบร้อย');
    await loadPayments();
  } catch (e) { toast(e.message, 'error'); }
}

async function deletePayment(id) {
  if (!(await confirmDialog('ต้องการลบบิลนี้ใช่หรือไม่?'))) return;
  try {
    await Api.del('/payments/' + id);
    toast('ลบบิลเรียบร้อย');
    await loadPayments();
  } catch (e) { toast(e.message, 'error'); }
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

(async function init() {
  renderNav('overdue');
  const presetStatus = getQueryParam('status');
  if (presetStatus) document.getElementById('filter-status').value = presetStatus;
  await loadSettings();
  await loadTenantFilterOptions();
  await loadPayments();

  const tenantId = getQueryParam('tenantId');
  if (tenantId && getQueryParam('openBill')) {
    document.getElementById('pay-tenant').value = tenantId;
    openPaymentModal();
  }
})();
