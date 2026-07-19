// nav.js — สร้างส่วนหัว (โลโก้/ชื่อหอพัก) และแถบเมนูด้านซ้ายให้เหมือนกันทุกหน้า
const NAV_ITEMS = [
  { key: 'dashboard', href: 'dashboard.html', icon: '🏠', label: 'ภาพรวม' },
  { key: 'rooms', href: 'rooms.html', icon: '🚪', label: 'ห้องพัก' },
  { key: 'tenants', href: 'tenants.html', icon: '👥', label: 'ผู้เช่า' },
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
    const today = new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    headerMount.innerHTML = `
      <header class="top-header">
        <a href="dashboard.html" class="brand">
          <span class="mark">🏠</span>
          <span class="name">${dormName}<small>${dormAddress || 'ระบบจัดการหอพัก'}</small></span>
        </a>
        <div class="right">
          <span class="today-pill">${today}</span>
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
        <nav class="nav-group">${links}</nav>
        <div class="sidebar-footer">
          <span class="dot"></span> เชื่อมต่อฐานข้อมูลอยู่
          <div class="v">Dorm Pro · ระบบจัดการหอพัก</div>
        </div>
      </aside>`;
  }
}
