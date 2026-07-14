const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../database');
const { requireAuth } = require('../middleware/auth');
const { sendFCM } = require('../services/fcm');

const router = express.Router();

// POST /devices — create device, returns pairing_code (admin-only)
router.post('/', requireAuth, (req, res) => {
  const { name, owner_label } = req.body;

  if (!name) {
    return res.status(400).json({ error: 'Device name required' });
  }

  // 6-char alphanumeric pairing code (easy to type on phone)
  const pairing_code = uuidv4().replace(/-/g, '').substring(0, 6).toUpperCase();

  const result = db.prepare(
    'INSERT INTO devices (name, owner_label, pairing_code) VALUES (?, ?, ?)'
  ).run(name, owner_label || null, pairing_code);

  res.status(201).json({
    id: result.lastInsertRowid,
    name,
    owner_label,
    pairing_code
  });
});

// GET /devices — list all devices (admin-only)
router.get('/', requireAuth, (req, res) => {
  const devices = db.prepare(
    'SELECT id, name, owner_label, paired, platform, last_seen_at, last_battery_pct, created_at FROM devices'
  ).all();

  res.json({ devices });
});

// DELETE /devices/:id — requires password re-confirmation (admin-only)
router.delete('/:id', requireAuth, (req, res) => {
  const { password } = req.body;

  if (!password) {
    return res.status(400).json({ error: 'Password required to confirm device removal' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid password' });
  }

  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!device) {
    return res.status(404).json({ error: 'Device not found' });
  }

  db.prepare('DELETE FROM devices WHERE id = ?').run(req.params.id);
  res.json({ message: 'Device removed', id: Number(req.params.id) });
});

// POST /devices/pair — called by Android app (no auth, uses pairing_code)
router.post('/pair', (req, res) => {
  const { pairing_code, fcm_token, platform } = req.body;

  if (!pairing_code || !fcm_token) {
    return res.status(400).json({ error: 'pairing_code and fcm_token required' });
  }

  const device = db.prepare('SELECT * FROM devices WHERE pairing_code = ?').get(pairing_code);
  if (!device) {
    return res.status(404).json({ error: 'Invalid pairing code' });
  }

  if (device.paired) {
    return res.status(409).json({ error: 'Device already paired' });
  }

  db.prepare(
    'UPDATE devices SET fcm_token = ?, platform = ?, paired = 1, last_seen_at = datetime(\'now\') WHERE id = ?'
  ).run(fcm_token, platform || 'android', device.id);

  res.json({
    message: 'Device paired successfully',
    device_id: device.id,
    device_name: device.name
  });
});

// POST /devices/:id/locate — trigger FCM push for location (admin-only)
router.post('/:id/locate', requireAuth, (req, res) => {
  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!device) {
    return res.status(404).json({ error: 'Device not found' });
  }

  if (!device.paired || !device.fcm_token) {
    return res.status(400).json({ error: 'Device not paired or missing FCM token' });
  }

  const request_id = uuidv4();
  const requested_at = new Date().toISOString();

  // Send FCM push to device
  sendFCM(device.fcm_token, {
    type: 'location_request',
    request_id,
    requested_at
  }).catch(err => {
    console.error('FCM send failed for device', device.id, err.message);
  });

  res.json({
    request_id,
    requested_at,
    device_id: device.id,
    message: 'Location request sent'
  });
});

// GET /devices/:id/locations — location history (admin-only)
router.get('/:id/locations', requireAuth, (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 50, 200);
  const offset = parseInt(req.query.offset) || 0;

  const locations = db.prepare(
    'SELECT * FROM locations WHERE device_id = ? ORDER BY received_at DESC LIMIT ? OFFSET ?'
  ).all(req.params.id, limit, offset);

  res.json({ locations });
});

module.exports = router;
