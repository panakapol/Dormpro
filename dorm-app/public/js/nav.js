// nav.js — สร้างส่วนหัว (โลโก้/ชื่อหอพัก) และแถบเมนูด้านซ้ายให้เหมือนกันทุกหน้า
// ปรับให้หน้าตาใกล้เคียงแอป Desktop "Dorm Pro": แถบหัวสีขาวด้านบน + sidebar สีกรมท่าด้านซ้าย
const NAV_ITEMS = [
  { key: 'dashboard', href: 'dashboard.html', icon: '🏠', label: 'ภาพรวม' },
  { key: 'rooms', href: 'rooms.html', icon: '🚪', label: 'ห้องพัก' },
  { key: 'tenants', href: 'tenants.html', icon: '🧑‍🤝‍🧑', label: 'ผู้เช่า' },
  { key: 'payments', href: 'payments.html', icon: '🧾', label: 'บิล / ชำระเงิน' },
  { key: 'settings', href: 'settings.html', icon: '⚙️', label: 'ตั้งค่า' }
];

async function renderNav(activeKey) {
  const sidebarMount = document.getElementById('sidebar-mount');
  const headerMount = document.getElementById('header-mount');
  if (!sidebarMount && !headerMount) return;

  let dormName = 'หอพักของฉัน';
  let dormAddress = '';
  try {
    const s = await Api.get('/settings');
    dormName = s.dormName || dormName;
    dormAddress = s.address || '';
  } catch (e) { /* เงียบไว้ ไม่ต้องขึ้น error ตอนโหลดเมนู */ }

  if (headerMount) {
    headerMount.innerHTML = `
      <header class="top-header">
        <a href="dashboard.html" class="brand">
          <span class="mark">🏠</span>
          <span class="name">${dormName}<small>${dormAddress || 'ระบบจัดการหอพัก'}</small></span>
        </a>
        <div class="right">
          <a href="rooms.html" class="btn btn-sm">+ เพิ่มห้อง</a>
          <a href="tenants.html" class="btn btn-sm btn-primary">+ เพิ่มผู้เช่า</a>
        </div>
      </header>`;
  }

  if (sidebarMount) {
    const links = NAV_ITEMS.map((item) => `
      <a class="nav-link ${item.key === activeKey ? 'active' : ''}" href="${item.href}">
        <span class="ic">${item.icon}</span><span>${item.label}</span>
      </a>`).join('');

    sidebarMount.innerHTML = `
      <aside class="sidebar">
        ${links}
        <div class="sidebar-footer">Dorm Pro · จัดการหอพัก</div>
      </aside>`;
  }
}
