// common.js — toast แจ้งเตือน + กล่องยืนยันก่อนลบ ใช้ร่วมกันทุกหน้า

function toast(message, type = 'ok') {
  let box = document.getElementById('toast');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toast';
    document.body.appendChild(box);
  }
  const item = document.createElement('div');
  item.className = 'toast-item' + (type === 'error' ? ' error' : '');
  item.textContent = message;
  box.appendChild(item);
  setTimeout(() => item.remove(), 3200);
}

function confirmDialog(message) {
  return new Promise((resolve) => {
    let backdrop = document.getElementById('confirm-backdrop');
    if (backdrop) backdrop.remove();
    backdrop = document.createElement('div');
    backdrop.id = 'confirm-backdrop';
    backdrop.className = 'modal-backdrop open';
    backdrop.innerHTML = `
      <div class="modal" style="max-width:360px;">
        <div class="modal-head"><h3>ยืนยันการทำรายการ</h3></div>
        <p style="color:var(--text);">${message}</p>
        <div class="modal-actions">
          <button class="btn" id="confirm-cancel">ยกเลิก</button>
          <button class="btn btn-danger" id="confirm-ok">ยืนยัน</button>
        </div>
      </div>`;
    document.body.appendChild(backdrop);
    backdrop.querySelector('#confirm-cancel').onclick = () => { backdrop.remove(); resolve(false); };
    backdrop.querySelector('#confirm-ok').onclick = () => { backdrop.remove(); resolve(true); };
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) { backdrop.remove(); resolve(false); } });
  });
}

// ใช้ตอนกด Check-out ผู้เช่า — ถามว่าจะหักค่าเสียหายเท่าไหร่ และคืนเงินมัดจำเท่าไหร่
// คืนค่าเป็น { deductionAmount, deductionNote, refundAmount } หรือ null ถ้ายกเลิก
function checkoutDialog(tenant) {
  return new Promise((resolve) => {
    let backdrop = document.getElementById('checkout-backdrop');
    if (backdrop) backdrop.remove();
    backdrop = document.createElement('div');
    backdrop.id = 'checkout-backdrop';
    backdrop.className = 'modal-backdrop open';
    const deposit = tenant.deposit || 0;
    backdrop.innerHTML = `
      <div class="modal" style="max-width:420px;">
        <div class="modal-head"><h3>🚪 Check-out — คืนเงินมัดจำ</h3></div>
        <p style="color:var(--text);">ผู้เช่า <b>${tenant.name}</b> มัดจำไว้ <b>฿${fmtMoney(deposit)}</b></p>
        <div class="field">
          <label>หักค่าเสียหาย (บาท)</label>
          <input id="co-deduction" type="number" min="0" max="${deposit}" value="0">
        </div>
        <div class="field">
          <label>สาเหตุที่หัก (ถ้ามี)</label>
          <input id="co-note" placeholder="เช่น ผนังเป็นรอย, อุปกรณ์ชำรุด">
        </div>
        <div class="field">
          <label>คืนเงินมัดจำ (บาท)</label>
          <input id="co-refund" type="number" min="0" value="${deposit}">
        </div>
        <div class="modal-actions">
          <button class="btn" id="co-cancel">ยกเลิก</button>
          <button class="btn btn-danger" id="co-ok">ยืนยัน Check-out</button>
        </div>
      </div>`;
    document.body.appendChild(backdrop);

    const deductionEl = backdrop.querySelector('#co-deduction');
    const refundEl = backdrop.querySelector('#co-refund');
    deductionEl.oninput = () => {
      const d = Math.max(0, Math.min(deposit, Number(deductionEl.value || 0)));
      refundEl.value = Math.max(0, deposit - d);
    };
    backdrop.querySelector('#co-cancel').onclick = () => { backdrop.remove(); resolve(null); };
    backdrop.querySelector('#co-ok').onclick = () => {
      const deductionAmount = Number(deductionEl.value || 0);
      const deductionNote = backdrop.querySelector('#co-note').value.trim();
      const refundAmount = Number(refundEl.value || 0);
      backdrop.remove();
      resolve({ deductionAmount, deductionNote, refundAmount });
    };
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) { backdrop.remove(); resolve(null); } });
  });
}

function fmtMoney(n) {
  return Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function fmtDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });
}
