const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database');
const { generateToken } = require('../middleware/auth');

const router = express.Router();

// POST /auth/login
router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  if (!bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = generateToken(user);
  res.json({
    token,
    user: { id: user.id, email: user.email }
  });
});

// POST /auth/logout — client-side token discard; server acknowledges
router.post('/logout', (req, res) => {
  // JWT is stateless — client discards token.
  // If token blacklisting needed later, add here.
  res.json({ message: 'Logged out' });
});

// POST /auth/setup — create initial admin account (only works if no users exist)
router.post('/setup', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (existingUsers.count > 0) {
    return res.status(403).json({ error: 'Admin account already exists. Use /auth/login instead.' });
  }

  const hash = bcrypt.hashSync(password, 12);
  const result = db.prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)').run(email, hash);

  const user = { id: result.lastInsertRowid, email };
  const token = generateToken(user);

  res.status(201).json({
    message: 'Admin account created',
    token,
    user
  });
});

// GET /auth/check-setup — returns true if setup is required
router.get('/check-setup', (req, res) => {
  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get();
  res.json({ setupRequired: existingUsers.count === 0 });
});

module.exports = router;
