// theme.js — สลับโหมดกลางวัน/กลางคืน จำค่าไว้ใน localStorage ของเบราว์เซอร์
(function () {
  const KEY = 'dorm-theme';
  const saved = localStorage.getItem(KEY) || 'light';
  document.documentElement.setAttribute('data-theme', saved);

  window.toggleTheme = function () {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(KEY, next);
    updateToggleLabel();
  };

  window.updateToggleLabel = function () {
    const btn = document.getElementById('theme-toggle-btn');
    if (!btn) return;
    const current = document.documentElement.getAttribute('data-theme');
    btn.innerHTML = current === 'dark' ? '☀️ โหมดสว่าง' : '🌙 โหมดมืด';
  };

  document.addEventListener('DOMContentLoaded', updateToggleLabel);
})();
