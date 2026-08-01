// reports.js — หน้า "สรุปยอดรายเดือน": เลือกเดือน แล้วดูสรุปรายรับ (บิลผู้เช่า) และรายจ่าย (ค่าน้ำ-ไฟ + ค่าซ่อมแซม) ของหอพัก ย้อนหลังได้

function monthLabel(ym) { return ym; }

function buildMonthOptions() {
  const sel = document.getElementById('report-month');
  const now = new Date();
  const opts = [];
  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = d.toISOString().slice(0, 7);
    opts.push(`<option value="${ym}">${ym}</option>`);
  }
  sel.innerHTML = opts.join('');
  sel.value = now.toISOString().slice(0, 7);
}

function statusBadge(status) {
  if (status === 'paid') return '<span class="badge badge-ok">จ่ายแล้ว</span>';
  if (status === 'overdue') return '<span class="badge badge-danger">ค้างชำระ</span>';
  return '<span class="badge badge-warn">รอชำระ</span>';
}

async function loadReport() {
  const month = document.getElementById('report-month').value;
  const payments = await Api.get('/payments?month=' + month);
  const tenants = await Api.get('/tenants?status=');

  let paid = 0, pending = 0, overdue = 0;
  payments.forEach((p) => {
    if (p.status === 'paid') paid += p.grandTotal;
    else if (p.status === 'overdue') overdue += p.grandTotal;
    else pending += p.grandTotal;
  });
  const total = paid + pending + overdue;

  document.getElementById('r-paid').textContent = '฿' + fmtMoney(paid);
  document.getElementById('r-pending').textContent = '฿' + fmtMoney(pending);
  document.getElementById('r-overdue').textContent = '฿' + fmtMoney(overdue);
  document.getElementById('r-total').textContent = '฿' + fmtMoney(total);

  const rowsEl = document.getElementById('report-rows');
  const emptyEl = document.getElementById('report-empty');

  if (!payments.length) {
    rowsEl.innerHTML = '';
    emptyEl.innerHTML = `<div class="empty"><div class="ic">📈</div>ยังไม่มีบิลในเดือนนี้</div>`;
  } else {
    emptyEl.innerHTML = '';
    rowsEl.innerHTML = payments.map((p) => {
      const t = tenants.find((x) => x.id === p.tenantId);
      return `
        <tr>
          <td>${t && t.room ? 'ห้อง ' + t.room.roomNumber : '-'}</td>
          <td>${t ? t.name : 'ไม่พบผู้เช่า'}</td>
          <td>${t ? t.contractMonths + ' เดือน' : '-'}</td>
          <td>฿${fmtMoney(p.rent)}</td>
          <td>฿${fmtMoney(p.electric)}</td>
          <td>฿${fmtMoney(p.water)}</td>
          <td>${statusBadge(p.status)}</td>
        </tr>`;
    }).join('');
  }

  await loadExpenses(month, paid);
}

// ---------- รายจ่าย (ค่าซ่อมแซม / ค่าน้ำ-ไฟที่หอพักจ่าย / อื่น ๆ) ----------

const EXP_CATEGORY_LABEL = { repair: '🔧 ซ่อมแซม', utility: '💡 น้ำ-ไฟ', other: '📦 อื่น ๆ' };

async function loadExpenses(month, incomeCollected) {
  const expenses = await Api.get('/expenses?month=' + month);
  const rooms = await Api.get('/rooms');

  let repair = 0, utility = 0, other = 0;
  expenses.forEach((e) => {
    if (e.category === 'repair') repair += e.amount;
    else if (e.category === 'utility') utility += e.amount;
    else other += e.amount;
  });
  const totalExpense = repair + utility + other;
  const net = incomeCollected - totalExpense;

  document.getElementById('e-repair').textContent = '฿' + fmtMoney(repair);
  document.getElementById('e-utility').textContent = '฿' + fmtMoney(utility);
  document.getElementById('e-other').textContent = '฿' + fmtMoney(other);
  document.getElementById('e-total').textContent = '฿' + fmtMoney(totalExpense);

  const netEl = document.getElementById('e-net');
  netEl.textContent = (net < 0 ? '-฿' : '฿') + fmtMoney(Math.abs(net));
  netEl.style.color = net >= 0 ? 'var(--ok)' : 'var(--danger)';

  const rowsEl = document.getElementById('expense-rows');
  const emptyEl = document.getElementById('expense-empty');

  if (!expenses.length) {
    rowsEl.innerHTML = '';
    emptyEl.innerHTML = `<div class="empty"><div class="ic">💸</div>ยังไม่มีรายจ่ายในเดือนนี้</div>`;
    return;
  }
  emptyEl.innerHTML = '';

  rowsEl.innerHTML = expenses
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((e) => {
      const room = rooms.find((r) => r.id === e.roomId);
      return `
        <tr>
          <td>${e.description || '-'}</td>
          <td>${EXP_CATEGORY_LABEL[e.category] || e.category}</td>
          <td>${room ? 'ห้อง ' + room.roomNumber : '-'}</td>
          <td><b>฿${fmtMoney(e.amount)}</b></td>
          <td class="text-right"><button class="btn btn-sm btn-danger" onclick="deleteExpense('${e.id}')">ลบ</button></td>
        </tr>`;
    }).join('');
}

function openExpenseModal() {
  document.getElementById('exp-category').value = 'utility';
  document.getElementById('exp-desc').value = '';
  document.getElementById('exp-amount').value = 0;
  document.getElementById('exp-target-month').textContent = document.getElementById('report-month').value;
  document.getElementById('expense-modal').classList.add('open');
}

async function submitExpense() {
  const category = document.getElementById('exp-category').value;
  const description = document.getElementById('exp-desc').value.trim();
  const amount = document.getElementById('exp-amount').value;
  const month = document.getElementById('report-month').value;

  try {
    await Api.post('/expenses', { category, description, amount, month });
    toast('บันทึกรายจ่ายเรียบร้อย');
    closeModal('expense-modal');
    await loadReport();
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteExpense(id) {
  if (!(await confirmDialog('ต้องการลบรายจ่ายนี้ใช่หรือไม่?'))) return;
  try {
    await Api.del('/expenses/' + id);
    toast('ลบรายจ่ายเรียบร้อย');
    await loadReport();
  } catch (e) { toast(e.message, 'error'); }
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

(async function init() {
  renderNav('reports');
  buildMonthOptions();
  await loadReport();
})();
