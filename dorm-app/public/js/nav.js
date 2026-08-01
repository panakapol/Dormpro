// nav.js — สร้างส่วนหัว (ชื่อหอพัก) และแถบเมนูด้านซ้ายให้เหมือนกันทุกหน้า
const NAV_GROUPS = [
  {
    heading: 'เมนูหลัก',
    items: [
      { key: 'all', href: 'dashboard.html', icon: '🏠', label: 'ห้องทั้งหมด' }
    ]
  },
  {
    heading: 'กรองตามสถานะ',
    items: [
      { key: 'vacant', href: 'dashboard.html?status=vacant', icon: '⬤', label: 'ห้องว่าง' },
      { key: 'occupied', href: 'dashboard.html?status=occupied', icon: '⬤', label: 'ห้องเต็ม' },
      { key: 'damaged', href: 'dashboard.html?status=damaged', icon: '⬤', label: 'ห้องชำรุด' }
    ]
  },
  {
    heading: 'การเงิน',
    items: [
      { key: 'overdue', href: 'payments.html?status=overdue', icon: '⚠️', label: 'ค้างชำระ' }
    ]
  },
  {
    heading: 'รายงาน',
    items: [
      { key: 'reports', href: 'reports.html', icon: '📈', label: 'สรุปยอดรายเดือน' }
    ]
  },
  {
    heading: 'ระบบ',
    items: [
      { key: 'settings', href: 'settings.html', icon: '🛠️', label: 'ตั้งค่าหอพัก' }
    ]
  }
];

async function renderNav(activeKey) {
  const sidebarMount = document.getElementById('sidebar-mount');
  const headerMount = document.getElementById('header-mount');
  if (!sidebarMount && !headerMount) return;

  let dormName = 'หอพักของฉัน';
  let dormAddress = '';
  let dormPhone = '';
  try {
    const s = await Api.get('/settings');
    dormName = s.dormName || dormName;
    dormAddress = s.address || '';
    dormPhone = s.phone || '';
  } catch (e) { /* เงียบไว้ ไม่ต้องขึ้น error ตอนโหลดเมนู */ }

  if (headerMount) {
    headerMount.innerHTML = `
      <header class="top-header">
        <a href="dashboard.html" class="brand">
          <span class="name">${dormName}<small>📍 ${dormAddress || 'ระบบจัดการหอพัก'}${dormPhone ? '&nbsp;&nbsp;📞 ' + dormPhone : ''}</small></span>
        </a>
        <div class="right"></div>
      </header>`;
  }

  if (sidebarMount) {
    const groupsHtml = NAV_GROUPS.map((group) => {
      const links = group.items.map((item) => `
        <a class="nav-link ${item.key === activeKey ? 'active' : ''}" href="${item.href}">
          <span class="ic">${item.icon}</span><span>${item.label}</span>
        </a>`).join('');
      return `<div class="nav-heading">${group.heading}</div><div class="nav-group">${links}</div>`;
    }).join('');

    sidebarMount.innerHTML = `
      <aside class="sidebar">
        <div class="sidebar-brand">DormPro</div>
        ${groupsHtml}
        <div class="sidebar-footer">
          <div class="sidebar-stats" id="sidebar-stats">
            <div class="row"><span>ห้องว่าง</span><b class="ok">—</b></div>
            <div class="row"><span>ห้องเต็ม</span><b class="danger">—</b></div>
            <div class="row"><span>ชำรุด</span><b class="warn">—</b></div>
            <div class="row total"><span>ทั้งหมด</span><b>—</b></div>
          </div>
        </div>
      </aside>`;

    loadSidebarStats();
  }
}

async function loadSidebarStats() {
  try {
    const s = await Api.get('/dashboard/summary');
    const box = document.getElementById('sidebar-stats');
    if (!box) return;
    const expiringRow = s.expiringCount > 0
      ? `<div class="row"><span>สัญญาใกล้หมด</span><b class="warn">${s.expiringCount} ห้อง</b></div>`
      : '';
    box.innerHTML = `
      <div class="row"><span>ห้องว่าง</span><b class="ok">${s.vacant} ห้อง</b></div>
      <div class="row"><span>ห้องเต็ม</span><b class="danger">${s.occupied} ห้อง</b></div>
      <div class="row"><span>ชำรุด</span><b class="warn">${s.damaged} ห้อง</b></div>
      ${expiringRow}
      <div class="row total"><span>ทั้งหมด</span><b>${s.totalRooms} ห้อง</b></div>
    `;
  } catch (e) { /* เงียบไว้ */ }
}
