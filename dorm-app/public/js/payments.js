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
  recalcPreview();
}

function recalcPreview() {
  const rent = Number(document.getElementById('pay-rent').value || 0);
  const water = Number(document.getElementById('pay-water-units').value || 0) * (settingsCache.waterRate || 0);
  const electric = Number(document.getElementById('pay-electric-units').value || 0) * (settingsCache.electricRate || 0);
  const other = Number(document.getElementById('pay-other').value || 0);
  document.getElementById('pay-preview-total').textContent = '฿' + fmtMoney(rent + water + electric + other);
}

function openPaymentModal() {
  if (!activeTenants.length) return toast('ยังไม่มีผู้เช่าที่กำลังเช่าอยู่', 'error');
  const now = new Date();
  document.getElementById('pay-month').value = now.toISOString().slice(0, 7);
  const due = new Date(now.getFullYear(), now.getMonth(), 5).toISOString().slice(0, 10);
  document.getElementById('pay-due').value = due;
  document.getElementById('pay-water-units').value = 0;
  document.getElementById('pay-electric-units').value = 0;
  document.getElementById('pay-other').value = 0;
  onTenantChange();
  document.getElementById('payment-modal').classList.add('open');
}

async function submitPayment() {
  const tenantId = document.getElementById('pay-tenant').value;
  const month = document.getElementById('pay-month').value;
  const dueDate = document.getElementById('pay-due').value;
  const waterUnits = document.getElementById('pay-water-units').value;
  const electricUnits = document.getElementById('pay-electric-units').value;
  const other = document.getElementById('pay-other').value;

  if (!tenantId || !month || !dueDate) return toast('กรุณากรอกข้อมูลให้ครบ', 'error');

  try {
    await Api.post('/payments', { tenantId, month, dueDate, waterUnits, electricUnits, other });
    toast('สร้างบิลเรียบร้อย');
    closeModal('payment-modal');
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
