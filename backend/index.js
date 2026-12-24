const express = require('express');
const cors = require('cors');
const path = require('path');
const { analysisRoutes, healthRoutes } = require('./routes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '2gb' }));
app.use(express.urlencoded({ limit: '2gb', extended: true }));

// API Routes
app.use('/api', analysisRoutes);
app.use('/api', healthRoutes);

// Serve static reports directory
app.use('/reports', express.static(path.join(__dirname, 'reports')));

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err.message);
    res.status(err.status || 500).json({
        success: false,
        error: err.message || 'Internal Server Error'
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint not found'
    });
});

const server = app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║           Aegis Testing Framework API                     ║
║           Running on port ${PORT}                             ║
╠═══════════════════════════════════════════════════════════╣
║  Endpoints:                                               ║
║  POST   /api/upload       - Upload ZIP for analysis       ║
║  GET    /api/status/:id   - Get analysis status           ║
║  GET    /api/download/:id - Download Excel report         ║
║  GET    /api/jobs         - List all jobs                 ║
║  DELETE /api/jobs/:id     - Delete a job                  ║
║  GET    /api/health       - Health check                  ║
║  GET    /api/info         - System info                   ║
╚═══════════════════════════════════════════════════════════╝
  `);
});

// Set server timeouts for large file uploads (30 minutes)
server.timeout = 30 * 60 * 1000;
server.requestTimeout = 30 * 60 * 1000;
server.keepAliveTimeout = 30 * 60 * 1000;
server.headersTimeout = 31 * 60 * 1000;
server.maxRequestsPerSocket = 0; // Unlimited requests per socket

module.exports = app;
