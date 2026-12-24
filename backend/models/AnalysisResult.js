/**
 * Analysis Result Model
 * Represents the structured results from all analysis tools
 */
class AnalysisResult {
    constructor() {
        this.codeQuality = {
            eslint: null,
            pmd: null
        };
        this.security = {
            semgrep: null,
            dependencyCheck: null,
            zap: null
        };
        this.testing = {
            playwright: null,
            newman: null,
            k6: null
        };
        this.summary = {
            total: 0,
            critical: 0,
            high: 0,
            medium: 0,
            low: 0,
            info: 0
        };
    }

    setCodeQualityResult(tool, result) {
        if (tool === 'eslint') this.codeQuality.eslint = result;
        if (tool === 'pmd') this.codeQuality.pmd = result;
    }

    setSecurityResult(tool, result) {
        if (tool === 'semgrep') this.security.semgrep = result;
        if (tool === 'dependencyCheck') this.security.dependencyCheck = result;
        if (tool === 'zap') this.security.zap = result;
    }

    setTestingResult(tool, result) {
        if (tool === 'playwright') this.testing.playwright = result;
        if (tool === 'newman') this.testing.newman = result;
        if (tool === 'k6') this.testing.k6 = result;
    }

    calculateSummary() {
        const allIssues = [
            ...(this.codeQuality.eslint?.issues || []),
            ...(this.codeQuality.pmd?.issues || []),
            ...(this.security.semgrep?.issues || []),
            ...(this.security.dependencyCheck?.issues || []),
            ...(this.testing.playwright?.issues || []),
            ...(this.testing.newman?.issues || [])
        ];

        this.summary = {
            total: allIssues.length,
            critical: 0,
            high: 0,
            medium: 0,
            low: 0,
            info: 0
        };

        for (const issue of allIssues) {
            const sev = issue.severity?.toLowerCase();
            if (sev === 'critical' || sev === 'error') this.summary.critical++;
            else if (sev === 'high') this.summary.high++;
            else if (sev === 'medium' || sev === 'warning') this.summary.medium++;
            else if (sev === 'low') this.summary.low++;
            else this.summary.info++;
        }

        return this.summary;
    }

    toJSON() {
        return {
            codeQuality: this.codeQuality,
            security: this.security,
            testing: this.testing,
            summary: this.summary
        };
    }
}

module.exports = AnalysisResult;
