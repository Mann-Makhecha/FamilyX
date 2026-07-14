const express = require('express');
const db = require('../database');

const router = express.Router();

// POST /locations — called by Android app after GPS fix
// No admin auth — device identifies via device_id + request_id
router.post('/', (req, res) => {
  const { device_id, request_id, lat, lng, accuracy, battery_pct } = req.body;

  if (!device_id || lat == null || lng == null) {
    return res.status(400).json({ error: 'device_id, lat, and lng required' });
  }

  const device = db.prepare('SELECT * FROM devices WHERE id = ? AND paired = 1').get(device_id);
  if (!device) {
    return res.status(404).json({ error: 'Unknown or unpaired device' });
  }

  // Store location
  const result = db.prepare(
    `INSERT INTO locations (device_id, lat, lng, accuracy, request_id, received_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))`
  ).run(device_id, lat, lng, accuracy || null, request_id || null);

  // Update device last-seen and battery
  db.prepare(
    `UPDATE devices SET last_seen_at = datetime('now'), last_battery_pct = ? WHERE id = ?`
  ).run(battery_pct != null ? battery_pct : device.last_battery_pct, device_id);

  res.status(201).json({
    id: result.lastInsertRowid,
    message: 'Location recorded'
  });
});

module.exports = router;
