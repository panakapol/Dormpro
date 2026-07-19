(async function loadReceipt() {
  const id = new URLSearchParams(window.location.search).get('paymentId');
  const body = document.getElementById('receipt-body');
  if (!id) {
    body.innerHTML = '<div class="empty">ไม่พบรหัสบิลที่ต้องการพิมพ์</div>';
    return;
  }
  try {
    const r = await Api.get('/receipt/' + id);
    const p = r.payment;
    const statusLabel = p.status === 'paid' ? 'ชำระแล้ว' : (p.status === 'overdue' ? 'เกินกำหนดชำระ' : 'รอชำระ');

    body.innerHTML = `
      <h2>ใบเสร็จรับเงิน / ใบแจ้งหนี้</h2>
      <div class="r-sub">${r.dorm.name} · ${r.dorm.address}</div>

      <div class="r-meta">
        <div><b>ผู้เช่า:</b> ${r.tenant ? r.tenant.name : '-'} ${r.tenant && r.tenant.phone ? '(' + r.tenant.phone + ')' : ''}</div>
        <div><b>ห้อง:</b> ${r.floor ? r.floor.name + ' / ' : ''}${r.room ? 'ห้อง ' + r.room.roomNumber : '-'}</div>
        <div><b>งวดเดือน:</b> ${p.month} &nbsp; | &nbsp; <b>ครบกำหนด:</b> ${fmtDate(p.dueDate)}</div>
        <div><b>สถานะ:</b> ${statusLabel}${p.paidDate ? ' (จ่ายเมื่อ ' + fmtDate(p.paidDate) + ')' : ''}</div>
      </div>

      <div class="r-row"><span>ค่าเช่าห้อง</span><span>฿${fmtMoney(p.rent)}</span></div>
      <div class="r-row"><span>ค่าน้ำ (${p.waterUnits || 0} หน่วย)</span><span>฿${fmtMoney(p.water)}</span></div>
      <div class="r-row"><span>ค่าไฟ (${p.electricUnits || 0} หน่วย)</span><span>฿${fmtMoney(p.electric)}</span></div>
      ${p.other ? `<div class="r-row"><span>ค่าใช้จ่ายอื่น ๆ</span><span>฿${fmtMoney(p.other)}</span></div>` : ''}
      ${p.lateFee > 0 ? `<div class="r-row" style="color:#b0402f;"><span>ค่าปรับจ่ายช้า (${p.lateDays} วัน)</span><span>฿${fmtMoney(p.lateFee)}</span></div>` : ''}

      <div class="r-total"><span>รวมทั้งสิ้น</span><span>฿${fmtMoney(p.grandTotal)}</span></div>

      <p style="text-align:center; font-size:11px; color:#888; margin-top:22px;">ออกใบเสร็จเมื่อ ${fmtDate(r.issuedAt)}</p>
    `;
  } catch (e) {
    body.innerHTML = `<div class="empty">${e.message}</div>`;
  }
})();
