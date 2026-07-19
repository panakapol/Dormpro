let floorsCache = [];

async function loadFloors() {
  floorsCache = await Api.get('/floors');
  const filterSel = document.getElementById('filter-floor');
  const roomSel = document.getElementById('room-floor');
  const opts = floorsCache.map((f) => `<option value="${f.id}">${f.name}</option>`).join('');
  filterSel.innerHTML = `<option value="">ทุกชั้น</option>` + opts;
  roomSel.innerHTML = opts || `<option value="">— ยังไม่มีชั้น กรุณาเพิ่มชั้นก่อน —</option>`;
}

async function loadRooms() {
  const floorId = document.getElementById('filter-floor').value;
  const status = document.getElementById('filter-status').value;
  const q = document.getElementById('filter-q').value;

  const params = new URLSearchParams();
  if (floorId) params.set('floorId', floorId);
  if (status) params.set('status', status);
  if (q) params.set('q', q);

  const rooms = await Api.get('/rooms?' + params.toString());
  const listEl = document.getElementById('room-list');

  if (!floorsCache.length) {
    listEl.innerHTML = `<div class="empty"><div class="ic">🏗️</div>เริ่มต้นด้วยการ “เพิ่มชั้น” ก่อน แล้วค่อยเพิ่มห้องในชั้นนั้น</div>`;
    return;
  }
  if (!rooms.length) {
    listEl.innerHTML = `<div class="empty"><div class="ic">🚪</div>ไม่พบห้องที่ตรงกับตัวกรอง</div>`;
    return;
  }

  const grouped = {};
  rooms.forEach((r) => {
    grouped[r.floorId] = grouped[r.floorId] || [];
    grouped[r.floorId].push(r);
  });

  listEl.innerHTML = Object.keys(grouped).map((floorId) => {
    const floor = floorsCache.find((f) => f.id === floorId);
    const tiles = grouped[floorId].map((r) => `
      <div class="room-tile ${r.status}" onclick="openRoomModal('${r.id}')">
        <div class="room-tile-top">
          <span class="room-ic">🚪</span>
          <span class="pill">${r.status === 'occupied' ? 'มีผู้เช่า' : 'ว่าง'}</span>
        </div>
        <div class="num">ห้อง ${r.roomNumber}</div>
        <div class="rent">฿${fmtMoney(r.rent)} <span class="text-muted">/เดือน</span></div>
      </div>
    `).join('');
    return `<div class="floor-block"><h3><span class="floor-dot"></span>${floor ? floor.name : 'ไม่ทราบชั้น'}<span class="floor-count">${grouped[floorId].length} ห้อง</span></h3><div class="room-grid">${tiles}</div></div>`;
  }).join('');
}

function openFloorModal() {
  document.getElementById('floor-name').value = '';
  document.getElementById('floor-modal').classList.add('open');
}

async function submitFloor() {
  const name = document.getElementById('floor-name').value.trim();
  if (!name) return toast('กรุณาระบุชื่อชั้น', 'error');
  try {
    await Api.post('/floors', { name });
    toast('เพิ่มชั้นเรียบร้อย');
    closeModal('floor-modal');
    await loadFloors();
    await loadRooms();
  } catch (e) { toast(e.message, 'error'); }
}

async function openRoomModal(roomId) {
  if (!floorsCache.length) return toast('กรุณาเพิ่มชั้นก่อน', 'error');
  document.getElementById('room-id').value = roomId || '';
  document.getElementById('room-delete-btn').style.display = roomId ? 'inline-flex' : 'none';
  document.getElementById('room-modal-title').textContent = roomId ? 'แก้ไขห้อง' : 'เพิ่มห้องใหม่';

  if (roomId) {
    const room = await Api.get('/rooms/' + roomId);
    document.getElementById('room-floor').value = room.floorId;
    document.getElementById('room-number').value = room.roomNumber;
    document.getElementById('room-rent').value = room.rent;
  } else {
    document.getElementById('room-number').value = '';
    document.getElementById('room-rent').value = '';
  }
  document.getElementById('room-modal').classList.add('open');
}

async function submitRoom() {
  const id = document.getElementById('room-id').value;
  const floorId = document.getElementById('room-floor').value;
  const roomNumber = document.getElementById('room-number').value.trim();
  const rent = document.getElementById('room-rent').value;
  if (!floorId || !roomNumber || rent === '') return toast('กรุณากรอกข้อมูลให้ครบ', 'error');

  try {
    if (id) {
      await Api.put('/rooms/' + id, { floorId, roomNumber, rent });
      toast('บันทึกการแก้ไขเรียบร้อย');
    } else {
      await Api.post('/rooms', { floorId, roomNumber, rent });
      toast('เพิ่มห้องเรียบร้อย');
    }
    closeModal('room-modal');
    await loadRooms();
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteRoom() {
  const id = document.getElementById('room-id').value;
  if (!(await confirmDialog('ต้องการลบห้องนี้ใช่หรือไม่? การลบไม่สามารถย้อนกลับได้'))) return;
  try {
    await Api.del('/rooms/' + id);
    toast('ลบห้องเรียบร้อย');
    closeModal('room-modal');
    await loadRooms();
  } catch (e) { toast(e.message, 'error'); }
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

(async function init() {
  renderNav('rooms');
  await loadFloors();
  await loadRooms();
})();
