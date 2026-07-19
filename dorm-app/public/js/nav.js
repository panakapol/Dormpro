// nav.js — สร้างแถบเมนูด้านซ้ายให้เหมือนกันทุกหน้า
const NAV_ITEMS = [
  { key: 'dashboard', href: 'dashboard.html', icon: '🏠', label: 'ภาพรวม' },
  { key: 'rooms', href: 'rooms.html', icon: '🚪', label: 'ห้องพัก' },
  { key: 'tenants', href: 'tenants.html', icon: '🧑‍🤝‍🧑', label: 'ผู้เช่า' },
  { key: 'payments', href: 'payments.html', icon: '🧾', label: 'บิล / ชำระเงิน' },
  { key: 'settings', href: 'settings.html', icon: '⚙️', label: 'ตั้งค่า' }
];

async function renderNav(activeKey) {
  const mount = document.getElementById('sidebar-mount');
  if (!mount) return;

  let dormName = 'หอพักของฉัน';
  try {
    const s = await Api.get('/settings');
    dormName = s.dormName || dormName;
  } catch (e) { /* เงียบไว้ ไม่ต้องขึ้น error ตอนโหลดเมนู */ }

  const links = NAV_ITEMS.map((item) => `
    <a class="nav-link ${item.key === activeKey ? 'active' : ''}" href="${item.href}">
      <span class="ic">${item.icon}</span><span>${item.label}</span>
    </a>`).join('');

  mount.innerHTML = `
    <aside class="sidebar">
      <a href="index.html" class="brand">
        <span class="mark">🏠</span>
        <span class="name">${dormName}<small>ระบบจัดการหอพัก</small></span>
      </a>
      ${links}
      <div class="sidebar-footer">
        <button class="btn theme-toggle" id="theme-toggle-btn" onclick="toggleTheme()"></button>
      </div>
    </aside>`;
  updateToggleLabel();
}
