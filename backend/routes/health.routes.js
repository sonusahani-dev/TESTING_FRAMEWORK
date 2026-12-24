const express = require('express');
const { HealthController } = require('../controllers');

const router = express.Router();

/**
 * Health Routes
 * 
 * GET /api/health - Health check
 * GET /api/info   - System info
 */

router.get('/health', HealthController.check);
router.get('/info', HealthController.info);

module.exports = router;
