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

function fmtMoney(n) {
  return Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function fmtDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });
}
