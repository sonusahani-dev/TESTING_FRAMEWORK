/**
 * Issue Model
 * Represents a single issue/finding from any analysis tool
 */
class Issue {
    constructor(data = {}) {
        this.file = data.file || '';
        this.line = data.line || 0;
        this.severity = data.severity || 'info';
        this.rule = data.rule || '';
        this.message = data.message || '';
        this.tool = data.tool || '';
        this.category = data.category || '';
    }

    static fromESLint(filePath, message, basePath) {
        const path = require('path');
        return new Issue({
            file: path.relative(basePath, filePath),
            line: message.line,
            severity: message.severity === 2 ? 'error' : 'warning',
            rule: message.ruleId,
            message: message.message,
            tool: 'ESLint',
            category: 'Code Quality'
        });
    }

    static fromPMD(filename, violation, basePath) {
        const path = require('path');
        const priorityMap = { 1: 'critical', 2: 'high', 3: 'medium', 4: 'low', 5: 'info' };
        return new Issue({
            file: path.relative(basePath, filename),
            line: violation.beginline,
            severity: priorityMap[violation.priority] || 'info',
            rule: violation.rule,
            message: violation.description,
            tool: 'PMD',
            category: 'Code Quality'
        });
    }

    static fromSemgrep(result, basePath) {
        const path = require('path');
        const severityMap = { ERROR: 'critical', WARNING: 'high', INFO: 'medium' };
        return new Issue({
            file: path.relative(basePath, result.path),
            line: result.start?.line || 0,
            severity: severityMap[result.extra?.severity] || 'info',
            rule: result.check_id,
            message: result.extra?.message || result.check_id,
            tool: 'Semgrep',
            category: 'Security (SAST)'
        });
    }

    static fromDependencyCheck(dependency, vulnerability) {
        return new Issue({
            file: dependency.fileName,
            line: 0,
            severity: vulnerability.severity?.toLowerCase() || 'medium',
            rule: vulnerability.name,
            message: vulnerability.description?.substring(0, 200) || vulnerability.name,
            tool: 'OWASP Dependency-Check',
            category: 'Security (SCA)'
        });
    }

    toJSON() {
        return {
            file: this.file,
            line: this.line,
            severity: this.severity,
            rule: this.rule,
            message: this.message,
            tool: this.tool,
            category: this.category
        };
    }
}

module.exports = Issue;
