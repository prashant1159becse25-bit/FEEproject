const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { testConnection, pool } = require('./config/db');
const { getJwtSecret } = require('./middleware/auth');
const { createGeneralApiLimiter } = require('./middleware/rateLimiters');
const errorHandler = require('./middleware/errorHandler');

// Route imports
const authRoutes = require('./routes/authRoutes');
const accountRoutes = require('./routes/accountRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const contactRoutes = require('./routes/contactRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const adminRoutes = require('./routes/adminRoutes');
const rewardRoutes = require('./routes/rewardRoutes');
const splitRoutes = require('./routes/splitRoutes');
const vaultRoutes = require('./routes/vaultRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Security & Parsing Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000'],
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check Endpoint (exempt from general API rate limiting)
app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 as is_alive, NOW() as server_time');
    res.json({
      success: true,
      status: 'UP',
      app: 'SmartPay Digital Payment Simulator & Ledger',
      database: 'Connected (MySQL 8.0)',
      timestamp: rows[0].server_time
    });
  } catch (error) {
    console.error('[Health Check Failed]:', error.message);
    res.status(503).json({
      success: false,
      status: 'DOWN',
      message: 'Service temporarily unavailable.'
    });
  }
});

// Two-Tier Rate Limiter: protects general /api routes while login/register use authLimiter
const generalApiLimiter = createGeneralApiLimiter();
app.use('/api', generalApiLimiter);

// REST API Endpoints
app.use('/api/auth', authRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/rewards', rewardRoutes);
app.use('/api/splits', splitRoutes);
app.use('/api/vault', vaultRoutes);

// 404 Route Handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.originalUrl} not found on SmartPay API server.`
  });
});

// Global Error Handler
app.use(errorHandler);

// Start Server after verifying Security Configuration and Database Connection
async function startServer() {
  try {
    getJwtSecret();
    await testConnection();
    app.listen(PORT, () => {
      console.log(`=======================================================`);
      console.log(`🚀 SmartPay Backend API running at http://localhost:${PORT}`);
      console.log(`🌐 Health check available at http://localhost:${PORT}/api/health`);
      console.log(`=======================================================`);
    });
  } catch (error) {
    console.error('[Server Startup Failure]:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
