// reports.js — หน้า "สรุปยอดรายเดือน": เลือกเดือน แล้วดูสรุปยอดจ่ายแล้ว/รอชำระ/ค้างชำระ พร้อมตารางบิลของเดือนนั้น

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
    return;
  }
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

(async function init() {
  renderNav('reports');
  buildMonthOptions();
  await loadReport();
})();
