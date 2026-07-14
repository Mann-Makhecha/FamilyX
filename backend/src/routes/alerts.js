const express = require('express');
const db = require('../database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// POST /alerts — called by Android app (SOS or tamper event)
// No admin auth — device-facing, highest priority
router.post('/', (req, res) => {
  const { device_id, type, message, lat, lng } = req.body;

  if (!device_id || !type) {
    return res.status(400).json({ error: 'device_id and type required' });
  }

  const validTypes = ['sos', 'tamper_uninstall_attempt', 'tamper_admin_disable_attempt'];
  if (!validTypes.includes(type)) {
    return res.status(400).json({ error: `type must be one of: ${validTypes.join(', ')}` });
  }

  const device = db.prepare('SELECT * FROM devices WHERE id = ? AND paired = 1').get(device_id);
  if (!device) {
    return res.status(404).json({ error: 'Unknown or unpaired device' });
  }

  const result = db.prepare(
    `INSERT INTO alerts (device_id, type, message, lat, lng, created_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))`
  ).run(device_id, type, message || null, lat || null, lng || null);

  // Update device last_seen
  db.prepare("UPDATE devices SET last_seen_at = datetime('now') WHERE id = ?").run(device_id);

  res.status(201).json({
    id: result.lastInsertRowid,
    message: 'Alert recorded',
    type
  });
});

// GET /alerts — list alerts (admin-only), filterable by acknowledged
router.get('/', requireAuth, (req, res) => {
  const { acknowledged, device_id, limit: rawLimit, offset: rawOffset } = req.query;
  const limit = Math.min(parseInt(rawLimit) || 50, 200);
  const offset = parseInt(rawOffset) || 0;

  let query = `
    SELECT a.*, d.name as device_name, d.owner_label 
    FROM alerts a 
    JOIN devices d ON a.device_id = d.id
  `;
  const conditions = [];
  const params = [];

  if (acknowledged !== undefined) {
    conditions.push('a.acknowledged = ?');
    params.push(acknowledged === 'true' ? 1 : 0);
  }

  if (device_id) {
    conditions.push('a.device_id = ?');
    params.push(device_id);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY a.created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const alerts = db.prepare(query).all(...params);
  res.json({ alerts });
});

// POST /alerts/:id/acknowledge — mark alert as acknowledged (admin-only)
router.post('/:id/acknowledge', requireAuth, (req, res) => {
  const alert = db.prepare('SELECT * FROM alerts WHERE id = ?').get(req.params.id);
  if (!alert) {
    return res.status(404).json({ error: 'Alert not found' });
  }

  db.prepare('UPDATE alerts SET acknowledged = 1 WHERE id = ?').run(req.params.id);
  res.json({ message: 'Alert acknowledged', id: Number(req.params.id) });
});

module.exports = router;
