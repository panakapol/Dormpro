const express = require('express');
const router = express.Router();
const { getDB } = require('../db');
const { getExpiringTenants } = require('../lib/contractAlerts');

router.get('/summary', async (req, res) => {
  const db = getDB();
  const floors = await db.collection('floors').find({}, { projection: { _id: 0 } }).toArray();
  const rooms = await db.collection('rooms').find({}, { projection: { _id: 0 } }).toArray();
  const tenants = await db.collection('tenants').find({}, { projection: { _id: 0 } }).toArray();
  const payments = await db.collection('payments').find({}, { projection: { _id: 0 } }).toArray();
  const settings = await db.collection('settings').findOne({ key: 'main' });

  const totalRooms = rooms.length;
  const occupied = rooms.filter((r) => r.status === 'occupied').length;
  const damaged = rooms.filter((r) => r.status === 'damaged').length;
  const vacant = totalRooms - occupied - damaged;
  const occupancyRate = totalRooms ? Math.round((occupied / totalRooms) * 1000) / 10 : 0;

  const today = new Date().toISOString().slice(0, 10);
  function daysBetween(a, b) { return Math.floor((new Date(b) - new Date(a)) / (24 * 60 * 60 * 1000)); }
  let overdueCount = 0, expectedThisMonth = 0, collectedThisMonth = 0;
  const thisMonth = today.slice(0, 7);

  payments.forEach((p) => {
    if (p.month === thisMonth) {
      expectedThisMonth += p.total;
      if (p.paidDate) collectedThisMonth += p.total;
    }
    if (!p.paidDate) {
      const lateDaysRaw = daysBetween(p.dueDate, today);
      if (lateDaysRaw > settings.graceDays) overdueCount += 1;
    }
  });

  const floorBreakdown = floors.map((f) => {
    const floorRooms = rooms.filter((r) => r.floorId === f.id);
    return {
      id: f.id, name: f.name,
      totalRooms: floorRooms.length,
      occupied: floorRooms.filter((r) => r.status === 'occupied').length,
      vacant: floorRooms.filter((r) => r.status === 'vacant').length,
      damaged: floorRooms.filter((r) => r.status === 'damaged').length
    };
  });

  const expiringContracts = await getExpiringTenants(Number(settings.contractAlertDaysBefore || 15));

  res.json({
    dormName: settings.dormName, address: settings.address,
    totalFloors: floors.length, totalRooms, occupied, vacant, damaged, occupancyRate,
    activeTenants: tenants.filter((t) => t.status === 'active').length,
    overdueCount, expectedThisMonth, collectedThisMonth, floorBreakdown,
    expiringContracts, expiringCount: expiringContracts.length
  });
});

module.exports = router;
