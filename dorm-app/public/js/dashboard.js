// dashboard.js — หน้า "ห้องทั้งหมด": แสดงห้องทั้งหมดแบ่งตามชั้น กรองตามสถานะได้
// คลิกห้องเพื่อดู/แก้ไขรายละเอียด รับผู้เช่าเข้าอยู่ แจ้งซ่อม หรือ Check-out จากในโมดัลเดียว

const STATUS_META = {
  vacant: { label: 'ว่าง', title: 'ห้องว่าง', sub: 'ห้องที่พร้อมให้เช่าตอนนี้' },
  occupied: { label: 'เต็ม', title: 'ห้องเต็ม', sub: 'ห้องที่มีผู้เช่าอยู่ในขณะนี้' },
  damaged: { label: 'ชำรุด', title: 'ห้องชำรุด', sub: 'ห้องที่กำลังซ่อมแซม ยังไม่พร้อมให้เช่า' }
};

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function roomIcon(room) {
  return room.roomType === 'fan' ? '🌀' : '❄️';
}

async function loadExpiringWidget() {
  const box = document.getElementById('expiring-widget');
  if (!box) return;
  try {
    const summary = await Api.get('/dashboard/summary');
    const list = summary.expiringContracts || [];
    if (!list.length) { box.innerHTML = ''; return; }
    const rows = list.slice(0, 8).map((t) => {
      const when = t.daysLeft < 0
        ? `<span class="badge badge-danger">เกินกำหนด ${Math.abs(t.daysLeft)} วัน</span>`
        : t.daysLeft === 0
          ? `<span class="badge badge-danger">หมดอายุวันนี้</span>`
          : `<span class="badge badge-warn">เหลืออีก ${t.daysLeft} วัน</span>`;
      return `
        <div class="detail-row" style="cursor:pointer;" onclick="window.location='tenants.html?edit=${t.tenantId}'">
          <span>${t.floorName ? t.floorName + ' / ' : ''}ห้อง ${t.roomNumber} — ${t.tenantName} <span class="text-muted" style="font-size:11.5px;">(หมด ${fmtDate(t.endDate)})</span></span>
          <span>${when}</span>
        </div>`;
    }).join('');
    box.innerHTML = `
      <div class="card mb-16" style="border-color:var(--warn);">
        <h4 style="margin-bottom:8px;">⏰ สัญญาใกล้หมดอายุ (${list.length} ห้อง)</h4>
        ${rows}
      </div>`;
  } catch (e) { /* เงียบไว้ ไม่ให้บล็อกหน้าหลัก */ }
}

async function loadRooms() {
  const statusFilter = getQueryParam('status');
  const titleEl = document.getElementById('page-title');
  const subEl = document.getElementById('page-sub');
  if (statusFilter && STATUS_META[statusFilter]) {
    titleEl.textContent = STATUS_META[statusFilter].title;
    subEl.textContent = STATUS_META[statusFilter].sub;
  } else {
    titleEl.textContent = 'ห้องทั้งหมด';
    subEl.textContent = 'ภาพรวมห้องพักทั้งหมด แบ่งตามชั้น';
    await loadExpiringWidget();
  }

  const floors = await Api.get('/floors');
  const rooms = await Api.get('/rooms');
  const activeTenants = await Api.get('/tenants?status=active');
  const listEl = document.getElementById('room-list');

  if (!floors.length) {
    listEl.innerHTML = `<div class="empty"><div class="ic">🏗️</div>ยังไม่มีชั้น — ไปที่ “ตั้งค่าหอพัก” เพื่อเพิ่มชั้นแรกของคุณ</div>`;
    return;
  }

  const visibleRooms = statusFilter ? rooms.filter((r) => r.status === statusFilter) : rooms;
  if (!visibleRooms.length) {
    listEl.innerHTML = `<div class="empty"><div class="ic">🚪</div>ไม่พบห้องในสถานะนี้</div>`;
    return;
  }

  listEl.innerHTML = floors.map((floor) => {
    const allInFloor = rooms.filter((r) => r.floorId === floor.id);
    const shown = allInFloor.filter((r) => !statusFilter || r.status === statusFilter);
    if (!shown.length) return '';

    const vacantCount = allInFloor.filter((r) => r.status === 'vacant').length;
    const occupiedCount = allInFloor.filter((r) => r.status === 'occupied').length;
    const damagedCount = allInFloor.filter((r) => r.status === 'damaged').length;

    const tiles = shown.map((r) => {
      const tenant = r.status === 'occupied' ? activeTenants.find((t) => t.roomId === r.id) : null;
      return `
      <div class="room-tile ${r.status}" onclick="openRoomModal('${r.id}')">
        <span class="pill">${STATUS_META[r.status].label}</span>
        <span class="room-ic">${roomIcon(r)}</span>
        <div class="num">ห้อง ${r.roomNumber}</div>
        <div class="floor-tag">${floor.name}</div>
        <div class="rent">฿${fmtMoney(r.rent)}/เดือน</div>
        ${tenant && tenant.note ? `<div class="tile-note">${tenant.note}</div>` : ''}
        ${tenant ? `<span class="tile-contract">รายเดือน</span>` : ''}
      </div>`;
    }).join('');

    return `
      <div class="floor-block">
        <h3>🏢 ${floor.name}
          <span class="floor-counts">
            ว่าง <b>${vacantCount}</b> | เต็ม <b>${occupiedCount}</b> | ชำรุด <b>${damagedCount}</b> | รวม <b>${allInFloor.length}</b> ห้อง
          </span>
        </h3>
        <div class="room-grid">${tiles}</div>
      </div>`;
  }).join('');
}

async function openRoomModal(roomId) {
  const modal = document.getElementById('room-modal');
  const body = document.getElementById('room-modal-body');
  body.innerHTML = 'กำลังโหลด...';
  modal.classList.add('open');

  const room = await Api.get('/rooms/' + roomId);
  const floors = await Api.get('/floors');
  const floor = floors.find((f) => f.id === room.floorId);
  const meta = STATUS_META[room.status];
  const badgeClass = room.status === 'vacant' ? 'badge-ok' : room.status === 'occupied' ? 'badge-danger' : 'badge-warn';

  let actionsHtml = '';
  let extraHtml = '';

  if (room.status === 'vacant') {
    actionsHtml = `
      <button class="btn btn-green btn-block mt-8" onclick="checkinRoom('${room.id}')">✅ รับผู้เช่า (Check-in)</button>
      <button class="btn btn-warn btn-block mt-8" onclick="openRepairModal('${room.id}', '${room.roomNumber}', 'vacant')">🔧 แจ้งซ่อม</button>`;
  } else if (room.status === 'damaged') {
    const repairs = await Api.get('/expenses?roomId=' + room.id + '&category=repair');
    extraHtml = `
      <div class="detail-card">
        <h4>ประวัติการแจ้งซ่อม</h4>
        ${repairs.length ? repairs.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map((r) => `
          <div class="detail-row"><span>${r.description || '(ไม่ได้ระบุ)'} <span class="text-muted" style="font-size:11px;">· ${r.month}</span></span><span>฿${fmtMoney(r.amount)}</span></div>
        `).join('') : '<p style="margin:0;">ยังไม่มีประวัติการแจ้งซ่อม</p>'}
      </div>`;
    actionsHtml = `<button class="btn btn-green btn-block mt-8" onclick="markFixed('${room.id}')">✅ ซ่อมเสร็จแล้ว (กลับเป็นห้องว่าง)</button>`;
  } else if (room.status === 'occupied') {
    const tenants = await Api.get('/tenants?roomId=' + room.id + '&status=active');
    const tenant = tenants[0];
    if (tenant) {
      const bills = await Api.get('/payments?tenantId=' + tenant.id);
      const repairs = await Api.get('/expenses?roomId=' + room.id + '&category=repair');
      const today = new Date();
      const daysLeft = Math.ceil((new Date(tenant.endDate) - today) / (24 * 60 * 60 * 1000));
      const contractStatus = daysLeft >= 0 ? `เหลืออีก ${daysLeft} วัน` : `เกินกำหนด ${Math.abs(daysLeft)} วัน`;

      extraHtml = `
        <div class="detail-card">
          <h4>ข้อมูลผู้เช่า</h4>
          <div class="detail-row"><span>ชื่อ-นามสกุล</span><span>${tenant.name}</span></div>
          <div class="detail-row"><span>เบอร์โทร</span><span>${tenant.phone || '-'}</span></div>
        </div>
        <div class="detail-card">
          <h4>ข้อมูลสัญญา</h4>
          <div class="detail-row"><span>ประเภทสัญญา</span><span>รายเดือน (${tenant.contractMonths} เดือน)</span></div>
          <div class="detail-row"><span>วันเริ่มสัญญา</span><span>${fmtDate(tenant.startDate)}</span></div>
          <div class="detail-row"><span>วันสิ้นสุดสัญญา</span><span>${fmtDate(tenant.endDate)}</span></div>
          <div class="detail-row"><span>สถานะสัญญา</span><span>${contractStatus}</span></div>
          <div class="detail-row"><span>เงินมัดจำ</span><span>฿${fmtMoney(tenant.deposit || 0)}</span></div>
        </div>
        <div class="detail-card">
          <h4>ประวัติบิล</h4>
          ${bills.length ? bills.sort((a, b) => (a.month < b.month ? 1 : -1)).map((b) => `
            <div class="bill-history-row"><span>${b.month}</span><span><b>฿${fmtMoney(b.grandTotal)}</b></span></div>
          `).join('') : '<p style="margin:0;">ยังไม่มีบิลของผู้เช่ารายนี้</p>'}
        </div>
        <div class="detail-card">
          <h4>ประวัติการแจ้งซ่อม</h4>
          ${repairs.length ? repairs.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map((r) => `
            <div class="detail-row"><span>${r.description || '(ไม่ได้ระบุ)'} <span class="text-muted" style="font-size:11px;">· ${r.month}</span></span><span>฿${fmtMoney(r.amount)}</span></div>
          `).join('') : '<p style="margin:0;">ยังไม่มีประวัติการแจ้งซ่อม</p>'}
        </div>`;

      actionsHtml = `
        <button class="btn btn-primary btn-block mt-8" onclick="billTenant('${tenant.id}')">💧 คิดค่าน้ำ-ไฟ</button>
        <button class="btn btn-warn btn-block mt-8" onclick="openRepairModal('${room.id}', '${room.roomNumber}', 'occupied')">🔧 แจ้งซ่อม</button>
        <button class="btn btn-block mt-8" onclick="editTenantFromRoom('${tenant.id}')">✏️ แก้ไขข้อมูลผู้เช่า</button>
        <button class="btn btn-danger btn-solid btn-block mt-8" onclick="checkoutTenant('${tenant.id}')">🚪 Check-out</button>`;
    } else {
      extraHtml = `<p>ไม่พบข้อมูลผู้เช่าของห้องนี้</p>`;
    }
  }

  body.innerHTML = `
    <div class="detail-head">
      <h3>ห้อง ${room.roomNumber} • ${floor ? floor.name : ''}</h3>
      <div class="flex gap-8" style="align-items:center;">
        <span class="badge ${badgeClass}">${meta.label}</span>
        <button class="btn btn-icon" onclick="closeModal('room-modal')">✕</button>
      </div>
    </div>

    <div class="detail-card">
      <h4>ข้อมูลห้อง</h4>
      <div class="detail-row"><span>ประเภทห้อง</span><span>${room.roomType === 'fan' ? 'ห้องพัดลม' : 'ห้องแอร์'}</span></div>
      <div class="detail-row"><span>ประเภทเตียง</span><span>${room.bedType === 'double' ? 'เตียงคู่' : 'เตียงเดี่ยว'}</span></div>
      <div class="detail-row"><span>ราคา/เดือน</span><span>฿${fmtMoney(room.rent)}</span></div>
    </div>

    ${extraHtml}
    ${actionsHtml}
  `;
}

function checkinRoom(roomId) {
  window.location = 'tenants.html?roomId=' + roomId;
}

function editTenantFromRoom(tenantId) {
  window.location = 'tenants.html?edit=' + tenantId;
}

function billTenant(tenantId) {
  window.location = 'payments.html?tenantId=' + tenantId + '&openBill=1';
}

async function checkoutTenant(tenantId) {
  const tenant = await Api.get('/tenants/' + tenantId);
  const result = await checkoutDialog(tenant);
  if (!result) return;
  try {
    await Api.post(`/tenants/${tenantId}/move-out`, result);
    toast(`บันทึกการย้ายออกเรียบร้อย — คืนเงินมัดจำ ฿${fmtMoney(result.refundAmount)}`);
    closeModal('room-modal');
    await loadRooms();
    await loadSidebarStats();
  } catch (e) { toast(e.message, 'error'); }
}

function openRepairModal(roomId, roomNumber, roomStatus) {
  document.getElementById('repair-room-id').value = roomId;
  document.getElementById('repair-room-status').value = roomStatus || 'vacant';
  document.getElementById('repair-room-label').textContent = 'ห้อง ' + roomNumber;
  document.getElementById('repair-desc').value = '';
  document.getElementById('repair-cost').value = 0;
  const note = document.getElementById('repair-status-note');
  note.textContent = roomStatus === 'occupied'
    ? 'ห้องนี้มีผู้เช่าอยู่ — บันทึกรายการแจ้งซ่อมนี้ไว้เท่านั้น สถานะห้องจะยังเป็น "เต็ม" เหมือนเดิม ผู้เช่าอยู่ต่อได้ตามปกติ'
    : 'ห้องนี้จะถูกเปลี่ยนสถานะเป็น "ชำรุด" จนกว่าจะกดว่าซ่อมเสร็จแล้ว';
  document.getElementById('repair-modal').classList.add('open');
}

async function submitRepair() {
  const roomId = document.getElementById('repair-room-id').value;
  const roomStatus = document.getElementById('repair-room-status').value;
  const description = document.getElementById('repair-desc').value.trim();
  const amount = document.getElementById('repair-cost').value;

  if (!description) return toast('กรุณาระบุว่าอะไรในห้องเสีย', 'error');

  try {
    // ห้องที่มีผู้เช่าอยู่: บันทึกประวัติแจ้งซ่อมไว้เฉยๆ ไม่เปลี่ยนสถานะห้อง เพราะผู้เช่ายังอยู่ต่อได้
    if (roomStatus !== 'occupied') {
      await Api.put(`/rooms/${roomId}/status`, { status: 'damaged' });
    }
    await Api.post('/expenses', {
      category: 'repair',
      roomId,
      description,
      amount,
      month: new Date().toISOString().slice(0, 7)
    });
    toast(roomStatus === 'occupied' ? 'บันทึกแจ้งซ่อมเรียบร้อย (สถานะห้องไม่เปลี่ยน)' : 'แจ้งซ่อมเรียบร้อย บันทึกค่าใช้จ่ายแล้ว');
    closeModal('repair-modal');
    closeModal('room-modal');
    await loadRooms();
    await loadSidebarStats();
  } catch (e) { toast(e.message, 'error'); }
}

async function markFixed(roomId) {
  try {
    await Api.put(`/rooms/${roomId}/status`, { status: 'vacant' });
    toast('ปรับห้องเป็น "ว่าง" เรียบร้อย');
    closeModal('room-modal');
    await loadRooms();
    await loadSidebarStats();
  } catch (e) { toast(e.message, 'error'); }
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

(async function init() {
  const statusFilter = getQueryParam('status');
  renderNav(statusFilter && STATUS_META[statusFilter] ? statusFilter : 'all');
  try {
    await loadRooms();
  } catch (e) { toast(e.message, 'error'); }
})();
