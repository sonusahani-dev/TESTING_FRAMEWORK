/**
 * Health Controller
 * Handles health check and system info endpoints
 */
const HealthController = {
    /**
     * Health check
     * GET /api/health
     */
    check(req, res) {
        res.json({
            success: true,
            status: 'healthy',
            timestamp: new Date().toISOString(),
            uptime: process.uptime()
        });
    },

    /**
     * System info
     * GET /api/info
     */
    info(req, res) {
        res.json({
            success: true,
            name: 'Aegis Testing Framework',
            version: '1.0.0',
            tools: {
                codeQuality: ['ESLint', 'PMD', 'SonarQube'],
                security: ['Semgrep', 'OWASP Dependency-Check', 'OWASP ZAP'],
                testing: ['Playwright', 'Newman', 'k6'],
                reporting: ['Allure', 'ExcelJS']
            }
        });
    }
};

module.exports = HealthController;
