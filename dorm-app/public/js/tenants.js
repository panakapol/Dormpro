async function loadTenants() {
  const status = document.getElementById('filter-status').value;
  const q = document.getElementById('filter-q').value;
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (q) params.set('q', q);

  const tenants = await Api.get('/tenants?' + params.toString());
  const rowsEl = document.getElementById('tenant-rows');
  const emptyEl = document.getElementById('tenant-empty');

  if (!tenants.length) {
    rowsEl.innerHTML = '';
    emptyEl.innerHTML = `<div class="empty"><div class="ic">🧑‍🤝‍🧑</div>ยังไม่มีผู้เช่าในรายการนี้</div>`;
    return;
  }
  emptyEl.innerHTML = '';

  rowsEl.innerHTML = tenants.map((t) => {
    const statusBadge = t.status === 'active'
      ? '<span class="badge badge-ok">กำลังเช่าอยู่</span>'
      : '<span class="badge badge-muted">ย้ายออกแล้ว</span>';
    const roomLabel = t.room ? `${t.floor ? t.floor.name + ' / ' : ''}ห้อง ${t.room.roomNumber}` : '-';
    return `
      <tr style="cursor:pointer;" onclick="openTenantModal('${t.id}')">
        <td><b>${t.name}</b><br><span class="text-muted" style="font-size:12px;">${t.phone || '-'}</span></td>
        <td>${roomLabel}</td>
        <td>${t.contractMonths} เดือน</td>
        <td>${fmtDate(t.endDate)}</td>
        <td>${statusBadge}</td>
        <td class="text-right"><span class="btn btn-sm" onclick="event.stopPropagation(); window.location='payments.html?tenantId=${t.id}'">ดูบิล →</span></td>
      </tr>`;
  }).join('');
}

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

async function loadVacantRoomOptions(currentRoomId, preselectRoomId) {
  const rooms = await Api.get('/rooms?status=vacant');
  const floors = await Api.get('/floors');
  const sel = document.getElementById('tenant-room');

  let options = rooms.map((r) => {
    const floor = floors.find((f) => f.id === r.floorId);
    return `<option value="${r.id}">${floor ? floor.name : ''} — ห้อง ${r.roomNumber} (฿${fmtMoney(r.rent)})</option>`;
  });

  if (currentRoomId && !rooms.find((r) => r.id === currentRoomId)) {
    // ตอนแก้ไข ผู้เช่าที่ยังเช่าอยู่ ห้องจะไม่อยู่ในลิสต์ห้องว่าง ต้องเติมกลับเข้าไปเพื่อแสดงผล
    options.unshift(`<option value="${currentRoomId}">ห้องปัจจุบัน</option>`);
  }

  sel.innerHTML = options.join('') || `<option value="">— ไม่มีห้องว่าง —</option>`;
  sel.disabled = !!currentRoomId; // แก้ไขผู้เช่าเดิม ไม่ให้ย้ายห้องจากตรงนี้ (ให้ย้ายออกแล้วเพิ่มใหม่แทน)
  if (currentRoomId) sel.value = currentRoomId;
  else if (preselectRoomId) sel.value = preselectRoomId;
}

async function openTenantModal(tenantId, preselectRoomId) {
  document.getElementById('tenant-id').value = tenantId || '';
  document.getElementById('tenant-modal-title').textContent = tenantId ? 'แก้ไขข้อมูลผู้เช่า' : 'เพิ่มผู้เช่าใหม่ (Check-in)';
  document.getElementById('tenant-moveout-btn').style.display = 'none';

  if (tenantId) {
    const t = await Api.get('/tenants/' + tenantId);
    await loadVacantRoomOptions(t.roomId);
    document.getElementById('tenant-name').value = t.name;
    document.getElementById('tenant-phone').value = t.phone || '';
    document.getElementById('tenant-contract').value = t.contractMonths;
    document.getElementById('tenant-start').value = t.startDate;
    document.getElementById('tenant-deposit').value = t.deposit || 0;
    document.getElementById('tenant-note').value = t.note || '';
    if (t.status === 'active') document.getElementById('tenant-moveout-btn').style.display = 'inline-flex';
  } else {
    await loadVacantRoomOptions(null, preselectRoomId);
    document.getElementById('tenant-name').value = '';
    document.getElementById('tenant-phone').value = '';
    document.getElementById('tenant-contract').value = '6';
    document.getElementById('tenant-start').value = new Date().toISOString().slice(0, 10);
    document.getElementById('tenant-deposit').value = 0;
    document.getElementById('tenant-note').value = '';
  }
  document.getElementById('tenant-modal').classList.add('open');
}

async function submitTenant() {
  const id = document.getElementById('tenant-id').value;
  const roomId = document.getElementById('tenant-room').value;
  const name = document.getElementById('tenant-name').value.trim();
  const phone = document.getElementById('tenant-phone').value.trim();
  const contractMonths = document.getElementById('tenant-contract').value;
  const startDate = document.getElementById('tenant-start').value;
  const deposit = document.getElementById('tenant-deposit').value;
  const note = document.getElementById('tenant-note').value.trim();

  if (!name || !startDate || (!id && !roomId)) return toast('กรุณากรอกข้อมูลให้ครบ', 'error');

  try {
    if (id) {
      await Api.put('/tenants/' + id, { name, phone, contractMonths, startDate, deposit, note });
      toast('บันทึกการแก้ไขเรียบร้อย');
    } else {
      await Api.post('/tenants', { roomId, name, phone, contractMonths, startDate, deposit, note });
      toast('รับผู้เช่าเข้าอยู่เรียบร้อย');
    }
    closeModal('tenant-modal');
    // ถ้ามาจากการ Check-in/แก้ไขจากหน้าห้อง ให้กลับไปหน้าห้องทั้งหมดต่อเลย
    if (getQueryParam('roomId') || getQueryParam('edit')) {
      window.location = 'dashboard.html';
      return;
    }
    await loadTenants();
  } catch (e) { toast(e.message, 'error'); }
}

async function moveOutTenant() {
  const id = document.getElementById('tenant-id').value;
  const tenant = await Api.get('/tenants/' + id);
  const result = await checkoutDialog(tenant);
  if (!result) return;
  try {
    await Api.post(`/tenants/${id}/move-out`, result);
    toast(`บันทึกการย้ายออกเรียบร้อย — คืนเงินมัดจำ ฿${fmtMoney(result.refundAmount)}`);
    closeModal('tenant-modal');
    if (getQueryParam('edit')) {
      window.location = 'dashboard.html';
      return;
    }
    await loadTenants();
  } catch (e) { toast(e.message, 'error'); }
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
  if (getQueryParam('roomId') || getQueryParam('edit')) window.location = 'dashboard.html';
}

(async function init() {
  renderNav('tenants');
  await loadTenants();

  const editId = getQueryParam('edit');
  const roomId = getQueryParam('roomId');
  if (editId) {
    openTenantModal(editId);
  } else if (roomId) {
    openTenantModal(null, roomId);
  }
})();
