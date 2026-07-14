require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

// Initialize database (creates tables on first run)
require('./database');

const authRoutes = require('./routes/auth');
const deviceRoutes = require('./routes/devices');
const locationRoutes = require('./routes/locations');
const alertRoutes = require('./routes/alerts');

const app = express();
const PORT = process.env.PORT || 3000;

// Security headers
app.use(helmet());

// CORS — admin panel calls from different origin in dev
app.use(cors());

// JSON body parsing
app.use(express.json());

// Rate limiting — gentle, mainly to stop buggy client retry loops.
// Alert POST has separate, more generous limit so SOS never gets dropped.
const generalLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, slow down' }
});

const alertPostLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30, // generous — SOS must never be dropped
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many alert requests' }
});

const locationPostLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many location reports' }
});

app.use('/api/', generalLimiter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api/locations', locationPostLimiter, locationRoutes);
app.use('/api/alerts', alertPostLimiter, alertRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`FamilyX backend running on port ${PORT}`);
});

module.exports = app;
