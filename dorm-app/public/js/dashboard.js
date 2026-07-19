async function loadDashboard() {
  try {
    const s = await Api.get('/dashboard/summary');

    document.getElementById('dorm-title').textContent = s.dormName;
    document.getElementById('dorm-address').textContent = s.address;

    const stats = [
      { icon: '🏢', label: 'ห้องทั้งหมด', value: s.totalRooms, hint: `${s.totalFloors} ชั้น`, cls: '' },
      { icon: '🔑', label: 'มีผู้เช่าอยู่', value: s.occupied, hint: `อัตราเข้าพัก ${s.occupancyRate}%`, cls: 'accent' },
      { icon: '🚪', label: 'ห้องว่าง', value: s.vacant, hint: 'พร้อมให้เช่า', cls: '' },
      { icon: '⏰', label: 'ค้างชำระ / เกินกำหนด', value: s.overdueCount, hint: 'ต้องติดตามด่วน', cls: s.overdueCount > 0 ? 'danger' : '' },
      { icon: '💰', label: 'รายรับเดือนนี้ (คาดการณ์)', value: '฿' + fmtMoney(s.expectedThisMonth), hint: `เก็บแล้ว ฿${fmtMoney(s.collectedThisMonth)}`, cls: '' }
    ];

    document.getElementById('stat-grid').innerHTML = stats.map((st) => `
      <div class="card stat-card ${st.cls}">
        <div class="stat-ic">${st.icon}</div>
        <div class="label">${st.label}</div>
        <div class="value">${st.value}</div>
        <div class="hint">${st.hint}</div>
      </div>
    `).join('');

    const floorEl = document.getElementById('floor-summary');
    if (!s.floorBreakdown.length) {
      floorEl.innerHTML = `<div class="empty"><div class="ic">🏗️</div>ยังไม่มีชั้น — ไปที่หน้า “ห้องพัก” เพื่อเพิ่มชั้นแรกของคุณ</div>`;
      return;
    }
    floorEl.innerHTML = s.floorBreakdown.map((f) => `
      <div class="flex" style="justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid var(--border);">
        <div><b>${f.name}</b> <span class="text-muted">(${f.totalRooms} ห้อง)</span></div>
        <div class="flex gap-8">
          <span class="badge badge-ok">${f.occupied} มีผู้เช่า</span>
          <span class="badge badge-muted">${f.vacant} ว่าง</span>
        </div>
      </div>
    `).join('');
  } catch (e) {
    toast(e.message, 'error');
  }
}

renderNav('dashboard');
loadDashboard();
