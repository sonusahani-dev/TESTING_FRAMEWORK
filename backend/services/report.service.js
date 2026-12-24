const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs');

/**
 * Generate a comprehensive Excel report from analysis results
 */
async function generateExcelReport(results, jobId) {
    const reportsDir = path.join(__dirname, '..', 'reports');
    if (!fs.existsSync(reportsDir)) {
        fs.mkdirSync(reportsDir, { recursive: true });
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Aegis Testing Framework';
    workbook.created = new Date();

    // Summary Sheet
    const summarySheet = workbook.addWorksheet('Summary', {
        properties: { tabColor: { argb: '4472C4' } }
    });
    createSummarySheet(summarySheet, results);

    // Code Quality Sheet
    const codeQualitySheet = workbook.addWorksheet('Code Quality', {
        properties: { tabColor: { argb: '70AD47' } }
    });
    createIssuesSheet(codeQualitySheet, [
        ...(results.codeQuality.eslint?.issues || []).map(i => ({ ...i, tool: 'ESLint' })),
        ...(results.codeQuality.pmd?.issues || []).map(i => ({ ...i, tool: 'PMD' }))
    ], 'Code Quality');

    // Security Sheet
    const securitySheet = workbook.addWorksheet('Security', {
        properties: { tabColor: { argb: 'ED7D31' } }
    });
    createIssuesSheet(securitySheet, [
        ...(results.security.semgrep?.issues || []).map(i => ({ ...i, tool: 'Semgrep' })),
        ...(results.security.dependencyCheck?.issues || []).map(i => ({ ...i, tool: 'Dependency-Check' }))
    ], 'Security');

    // Unit Tests Sheet (NEW - Dedicated)
    const unitTestSheet = workbook.addWorksheet('Unit Tests', {
        properties: { tabColor: { argb: '00B050' } }
    });
    createIssuesSheet(unitTestSheet,
        (results.testing.unitTests?.issues || []).map(i => ({ ...i, tool: 'Unit Tests' })),
        'Unit Testing'
    );

    // Regression Tests Sheet (NEW - Dedicated)
    const regressionSheet = workbook.addWorksheet('Regression Tests', {
        properties: { tabColor: { argb: 'FF6600' } }
    });
    createIssuesSheet(regressionSheet,
        (results.testing.regressionTests?.issues || []).map(i => ({ ...i, tool: 'Regression Tests' })),
        'Regression Analysis'
    );

    // UI & API Testing Sheet
    const uiApiSheet = workbook.addWorksheet('UI & API Testing', {
        properties: { tabColor: { argb: '9E480E' } }
    });
    createIssuesSheet(uiApiSheet, [
        ...(results.testing.playwright?.issues || []).map(i => ({ ...i, tool: 'Playwright' })),
        ...(results.testing.newman?.issues || []).map(i => ({ ...i, tool: 'Newman' })),
        ...(results.testing.k6?.issues || []).map(i => ({ ...i, tool: 'k6' }))
    ], 'UI & API Testing');

    // Tool Status Sheet
    const toolStatusSheet = workbook.addWorksheet('Tool Status', {
        properties: { tabColor: { argb: '7030A0' } }
    });
    createToolStatusSheet(toolStatusSheet, results);

    const reportPath = path.join(reportsDir, `aegis-report-${jobId}.xlsx`);
    await workbook.xlsx.writeFile(reportPath);

    // Also generate CSV for each category
    await generateCSV(results, jobId, reportsDir);

    return reportPath;
}

function createSummarySheet(sheet, results) {
    // Header
    sheet.mergeCells('A1:F1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = 'AEGIS Testing Framework - Analysis Summary';
    titleCell.font = { size: 18, bold: true, color: { argb: 'FFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '2F5496' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 40;

    // Summary Stats
    const stats = results.summary;
    sheet.addRow([]);
    sheet.addRow(['Metric', 'Count']);
    sheet.addRow(['Total Issues', stats.total]);
    sheet.addRow(['Critical', stats.critical]);
    sheet.addRow(['High', stats.high]);
    sheet.addRow(['Medium', stats.medium]);
    sheet.addRow(['Low', stats.low]);
    sheet.addRow(['Info', stats.info]);

    // Style header row
    const headerRow = sheet.getRow(3);
    headerRow.font = { bold: true, color: { argb: 'FFFFFF' } };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '4472C4' } };

    // Column widths
    sheet.getColumn(1).width = 20;
    sheet.getColumn(2).width = 15;

    // Add severity coloring
    for (let i = 4; i <= 9; i++) {
        const row = sheet.getRow(i);
        const colors = ['', 'C00000', 'ED7D31', 'FFC000', '70AD47', '5B9BD5'];
        row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colors[i - 3] || 'FFFFFF' } };
        if (i <= 6) row.getCell(1).font = { color: { argb: 'FFFFFF' } };
    }
}

function createIssuesSheet(sheet, issues, category) {
    // Enhanced header matching industry standard format
    const headers = ['Rule', 'Message', 'Category', 'Priority', 'Severity', 'Language', 'File', 'Line', 'Status', 'Resolution', 'Comments'];
    const headerRow = sheet.addRow(headers);
    headerRow.font = { bold: true, color: { argb: 'FFFFFF' } };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '4472C4' } };
    headerRow.alignment = { horizontal: 'center', vertical: 'middle' };

    // Column widths
    sheet.getColumn(1).width = 20;  // Rule (Bug ID)
    sheet.getColumn(2).width = 55;  // Message
    sheet.getColumn(3).width = 22;  // Category (Bug Type)
    sheet.getColumn(4).width = 10;  // Priority
    sheet.getColumn(5).width = 10;  // Severity
    sheet.getColumn(6).width = 12;  // Language
    sheet.getColumn(7).width = 45;  // File
    sheet.getColumn(8).width = 8;   // Line
    sheet.getColumn(9).width = 12;  // Status
    sheet.getColumn(10).width = 12; // Resolution
    sheet.getColumn(11).width = 15; // Comments

    // Data rows
    issues.forEach((issue, index) => {
        const bugId = generateBugId(issue);
        const bugType = getBugType(issue.rule);
        const language = detectLanguage(issue.file);
        const priority = getPriority(issue.severity);

        const row = sheet.addRow([
            bugId,                           // Rule (Bug ID)
            issue.message,                    // Message
            bugType,                          // Category (Bug Type)
            priority,                         // Priority
            (issue.severity || 'info').toUpperCase(),  // Severity
            language,                         // Language
            issue.file,                       // File
            issue.line || 0,                  // Line
            'TO_REVIEW',                      // Status
            'OPEN',                           // Resolution
            ''                                // Comments
        ]);

        // Color code severity
        const severityCell = row.getCell(5);
        const colors = {
            CRITICAL: 'C00000',
            ERROR: 'C00000',
            HIGH: 'ED7D31',
            MEDIUM: 'FFC000',
            WARNING: 'FFC000',
            LOW: '70AD47',
            INFO: '5B9BD5'
        };
        const color = colors[issue.severity?.toUpperCase()] || '5B9BD5';
        severityCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
        if (['CRITICAL', 'ERROR', 'HIGH'].includes(issue.severity?.toUpperCase())) {
            severityCell.font = { color: { argb: 'FFFFFF' } };
        }

        // Color code priority
        const priorityCell = row.getCell(4);
        const priorityColors = { HIGH: 'C00000', MEDIUM: 'FFC000', LOW: '70AD47' };
        priorityCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: priorityColors[priority] || 'FFFFFF' } };
        if (priority === 'HIGH') {
            priorityCell.font = { color: { argb: 'FFFFFF' } };
        }

        // Color code status
        const statusCell = row.getCell(9);
        statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '5B9BD5' } };
        statusCell.font = { color: { argb: 'FFFFFF' } };
    });

    // Auto filter
    if (issues.length > 0) {
        sheet.autoFilter = { from: 'A1', to: `K${issues.length + 1}` };
    }

    // Freeze header row
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
}

/**
 * Generate a unique Bug ID based on rule and tool
 */
function generateBugId(issue) {
    const tool = issue.tool || 'aegis';
    const rule = issue.rule || 'unknown';

    // Create a short hash from the rule
    const prefixMap = {
        'ESLint': 'eslint',
        'PMD': 'pmd',
        'Semgrep': 'semgrep',
        'Dependency-Check': 'cve',
        'Unit Tests': 'test',
        'Regression Tests': 'regr',
        'Playwright': 'ui',
        'Newman': 'api',
        'k6': 'perf'
    };

    const prefix = prefixMap[tool] || 'aegis';
    const ruleId = rule.replace(/[^a-zA-Z0-9-]/g, '-').substring(0, 20);

    return `${prefix}:${ruleId}`;
}

/**
 * Get bug type category with industry-standard Bug IDs
 * Includes OWASP, CWE, and SonarQube IDs for developer reference
 */
function getBugType(rule) {
    if (!rule) return 'Others (A00)';

    const r = rule.toLowerCase();

    // Security vulnerabilities - OWASP Top 10 2021 & CWE IDs
    if (r.includes('sql') || r.includes('injection'))
        return 'SQL Injection (CWE-89, A03:2021)';
    if (r.includes('xss') || r.includes('cross-site-script'))
        return 'Cross-Site Scripting XSS (CWE-79, A03:2021)';
    if (r.includes('regex') || r.includes('redos') || r.includes('super-linear'))
        return 'Denial of Service DoS (S5852, CWE-1333)';
    if (r.includes('path-traversal') || r.includes('directory'))
        return 'Path Traversal (CWE-22, A01:2021)';
    if (r.includes('command') || r.includes('exec') || r.includes('eval'))
        return 'Command Injection (CWE-78, A03:2021)';
    if (r.includes('csrf') || r.includes('cross-site-request'))
        return 'CSRF (CWE-352, A01:2021)';
    if (r.includes('auth') || r.includes('password') || r.includes('credential'))
        return 'Authentication Issue (CWE-287, A07:2021)';
    if (r.includes('crypto') || r.includes('encrypt') || r.includes('hash'))
        return 'Cryptographic Failure (CWE-327, A02:2021)';
    if (r.includes('secret') || r.includes('hardcoded') || r.includes('api-key'))
        return 'Hardcoded Secrets (CWE-798, S6418)';
    if (r.includes('insecure') || r.includes('unsafe') || r.includes('vulnerable'))
        return 'Insecure Code (CWE-676, A06:2021)';
    if (r.includes('cve') || r.includes('vulnerability') || r.includes('outdated'))
        return 'Known Vulnerability (A06:2021)';
    if (r.includes('ssrf') || r.includes('server-side-request'))
        return 'SSRF (CWE-918, A10:2021)';
    if (r.includes('xxe') || r.includes('xml-external'))
        return 'XXE Injection (CWE-611, A05:2021)';
    if (r.includes('deserial'))
        return 'Insecure Deserialization (CWE-502, A08:2021)';
    if (r.includes('cors') || r.includes('origin'))
        return 'CORS Misconfiguration (CWE-942, S5122)';
    if (r.includes('log') && (r.includes('inject') || r.includes('forge')))
        return 'Log Injection (CWE-117, A09:2021)';
    if (r.includes('header') && r.includes('inject'))
        return 'HTTP Header Injection (CWE-113, S5167)';
    if (r.includes('open-redirect') || r.includes('url-redirect'))
        return 'Open Redirect (CWE-601, S5146)';

    // Code quality - SonarQube rules
    if (r.includes('unused') || r.includes('dead-code') || r.includes('no-unused'))
        return 'Dead Code (S1481, S1144)';
    if (r.includes('complexity') || r.includes('nested') || r.includes('cognitive'))
        return 'Code Complexity (S3776, CWE-1121)';
    if (r.includes('duplicate') || r.includes('copy') || r.includes('clone'))
        return 'Code Duplication (S1192, S4144)';
    if (r.includes('magic') || r.includes('literal') || r.includes('number'))
        return 'Magic Number (S109, S1192)';
    if (r.includes('naming') || r.includes('convention') || r.includes('camel'))
        return 'Naming Convention (S100, S101)';
    if (r.includes('long-line') || r.includes('line-length') || r.includes('max-len'))
        return 'Line Too Long (S103, S1479)';
    if (r.includes('empty') || r.includes('missing'))
        return 'Missing Implementation (S1186, S108)';
    if (r.includes('console') || r.includes('debug'))
        return 'Debug Code (S2228, S106)';

    // Testing issues
    if (r.includes('low-test') || r.includes('no-test') || r.includes('coverage'))
        return 'Low Test Coverage (S2699, T001)';
    if (r.includes('assert') || r.includes('expect') || r.includes('no-assertion'))
        return 'Missing Assertion (S2699, T002)';
    if (r.includes('skip') || r.includes('ignore') || r.includes('disabled'))
        return 'Skipped Test (S1607, T003)';
    if (r.includes('regression') || r.includes('fixme') || r.includes('todo'))
        return 'Regression Risk (S1134, T004)';
    if (r.includes('deprecated'))
        return 'Deprecated Usage (S1874, S5738)';
    if (r.includes('flaky') || r.includes('timeout') || r.includes('hardcoded-timeout'))
        return 'Flaky Test (S5973, T005)';
    if (r.includes('testability') || r.includes('mock') || r.includes('global-state'))
        return 'Testability Issue (S2970, T006)';

    // Performance issues
    if (r.includes('sync') || r.includes('blocking') || r.includes('synchronous'))
        return 'Blocking Operation (S4462, P001)';
    if (r.includes('memory') || r.includes('leak') || r.includes('listener'))
        return 'Memory Leak (CWE-401, P002)';
    if (r.includes('n-plus-one') || r.includes('n+1') || r.includes('loop-query'))
        return 'N+1 Query Problem (P003)';
    if (r.includes('cache') || r.includes('optimize') || r.includes('memoize'))
        return 'Missing Optimization (P004)';
    if (r.includes('large') || r.includes('function') || r.includes('method'))
        return 'Large Function (S138, S1188)';

    // API/Network issues
    if (r.includes('api') || r.includes('endpoint') || r.includes('rest'))
        return 'API Issue (S4529, N001)';
    if (r.includes('http') || r.includes('request') || r.includes('fetch'))
        return 'Network Issue (S4830, N002)';
    if (r.includes('error-handling') || r.includes('catch') || r.includes('exception'))
        return 'Error Handling (S1181, CWE-754)';
    if (r.includes('timeout') && !r.includes('test'))
        return 'Missing Timeout (S4830, N003)';
    if (r.includes('retry') || r.includes('resilience'))
        return 'Missing Retry Logic (N004)';

    // Environment/Configuration
    if (r.includes('env') || r.includes('process.env') || r.includes('config'))
        return 'Environment Config (S5332, C001)';
    if (r.includes('date') || r.includes('random') || r.includes('deterministic'))
        return 'Non-Deterministic (S2245, C002)';
    if (r.includes('singleton') || r.includes('instance'))
        return 'Singleton Pattern (S6397, C003)';

    return 'Others (A00)';
}

/**
 * Detect programming language from file extension
 * Comprehensive mapping for accurate language detection
 */
function detectLanguage(file) {
    if (!file || file === 'project') return 'Project';

    // Handle paths with multiple dots (like component.test.tsx)
    const parts = file.split('/').pop()?.split('\\').pop() || file;
    const segments = parts.split('.');

    // Get the actual extension (last segment)
    let ext = segments.length > 1 ? segments[segments.length - 1].toLowerCase() : '';

    // For .d.ts files
    if (segments.length >= 2 && segments[segments.length - 2] === 'd' && ext === 'ts') {
        return 'TypeScript';
    }

    const langMap = {
        // JavaScript ecosystem
        'js': 'JavaScript',
        'mjs': 'JavaScript',
        'cjs': 'JavaScript',
        'jsx': 'JavaScript/JSX',
        'ts': 'TypeScript',
        'tsx': 'TypeScript/TSX',
        'mts': 'TypeScript',
        'cts': 'TypeScript',

        // Python
        'py': 'Python',
        'pyw': 'Python',
        'pyx': 'Python/Cython',
        'pyi': 'Python',

        // Java ecosystem
        'java': 'Java',
        'kt': 'Kotlin',
        'kts': 'Kotlin',
        'scala': 'Scala',
        'groovy': 'Groovy',

        // .NET
        'cs': 'C#',
        'vb': 'VB.NET',
        'fs': 'F#',

        // C/C++
        'c': 'C',
        'h': 'C',
        'cpp': 'C++',
        'cc': 'C++',
        'cxx': 'C++',
        'hpp': 'C++',
        'hxx': 'C++',

        // Web technologies
        'html': 'HTML',
        'htm': 'HTML',
        'css': 'CSS',
        'scss': 'SCSS',
        'sass': 'SASS',
        'less': 'LESS',
        'vue': 'Vue',
        'svelte': 'Svelte',

        // Other languages
        'go': 'Go',
        'rs': 'Rust',
        'rb': 'Ruby',
        'php': 'PHP',
        'swift': 'Swift',
        'dart': 'Dart',
        'lua': 'Lua',
        'r': 'R',
        'pl': 'Perl',
        'pm': 'Perl',

        // Shell scripting
        'sh': 'Shell',
        'bash': 'Bash',
        'zsh': 'Zsh',
        'ps1': 'PowerShell',
        'psm1': 'PowerShell',
        'bat': 'Batch',
        'cmd': 'Batch',

        // Data formats
        'json': 'JSON',
        'yaml': 'YAML',
        'yml': 'YAML',
        'xml': 'XML',
        'toml': 'TOML',
        'ini': 'INI',

        // Database
        'sql': 'SQL',
        'prisma': 'Prisma',

        // Documentation
        'md': 'Markdown',
        'mdx': 'MDX',
        'rst': 'reStructuredText'
    };

    return langMap[ext] || 'Unknown';
}


/**
 * Get priority based on severity
 */
function getPriority(severity) {
    if (!severity) return 'LOW';

    const s = severity.toLowerCase();
    if (s === 'critical' || s === 'error' || s === 'high') return 'HIGH';
    if (s === 'medium' || s === 'warning') return 'MEDIUM';
    return 'LOW';
}

function createToolStatusSheet(sheet, results) {
    const headers = ['Test Type', 'Category', 'Status', 'Issues Found', 'Notes'];
    const headerRow = sheet.addRow(headers);
    headerRow.font = { bold: true, color: { argb: 'FFFFFF' } };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '7030A0' } };

    const testTypes = [
        { name: 'Code Quality (ESLint)', cat: 'SAST', data: results.codeQuality.eslint },
        { name: 'Code Structure (PMD)', cat: 'SAST', data: results.codeQuality.pmd },
        { name: 'Security Analysis (SAST)', cat: 'Security', data: results.security.semgrep },
        { name: 'Dependency Scan (SCA)', cat: 'Security', data: results.security.dependencyCheck },
        { name: 'Unit Testing', cat: 'Testing', data: results.testing.unitTests },
        { name: 'Regression Testing', cat: 'Testing', data: results.testing.regressionTests },
        { name: 'UI Testing', cat: 'Testing', data: results.testing.playwright },
        { name: 'API Testing', cat: 'Testing', data: results.testing.newman },
        { name: 'Load Testing', cat: 'Performance', data: results.testing.k6 }
    ];

    testTypes.forEach(testType => {
        const status = testType.data?.error ? 'Error' : (testType.data?.skipped ? 'Skipped' : 'Completed');
        const issueCount = testType.data?.issues?.length || 0;
        const notes = testType.data?.error || testType.data?.reason || '';

        const row = sheet.addRow([testType.name, testType.cat, status, issueCount, notes]);

        const statusCell = row.getCell(3);
        const statusColors = { Completed: '70AD47', Skipped: 'FFC000', Error: 'C00000' };
        statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusColors[status] } };
        if (status === 'Error') statusCell.font = { color: { argb: 'FFFFFF' } };
    });

    sheet.getColumn(1).width = 25;
    sheet.getColumn(2).width = 20;
    sheet.getColumn(3).width = 12;
    sheet.getColumn(4).width = 15;
    sheet.getColumn(5).width = 40;
}

async function generateCSV(results, jobId, reportsDir) {
    const allIssues = [
        ...(results.codeQuality.eslint?.issues || []).map(i => ({ ...i, testType: 'Code Quality (ESLint)', category: 'SAST' })),
        ...(results.codeQuality.pmd?.issues || []).map(i => ({ ...i, testType: 'Code Structure (PMD)', category: 'SAST' })),
        ...(results.security.semgrep?.issues || []).map(i => ({ ...i, testType: 'Security Analysis (SAST)', category: 'Security' })),
        ...(results.security.dependencyCheck?.issues || []).map(i => ({ ...i, testType: 'Dependency Scan (SCA)', category: 'Security' })),
        ...(results.testing.unitTests?.issues || []).map(i => ({ ...i, testType: 'Unit Testing', category: 'Testing' })),
        ...(results.testing.regressionTests?.issues || []).map(i => ({ ...i, testType: 'Regression Testing', category: 'Testing' })),
        ...(results.testing.playwright?.issues || []).map(i => ({ ...i, testType: 'UI Testing', category: 'Testing' })),
        ...(results.testing.newman?.issues || []).map(i => ({ ...i, testType: 'API Testing', category: 'Testing' })),
        ...(results.testing.k6?.issues || []).map(i => ({ ...i, testType: 'Load Testing', category: 'Performance' }))
    ];

    const csvContent = [
        'Test Type,Category,File,Line,Severity,Rule,Message',
        ...allIssues.map(i =>
            `"${i.testType}","${i.category}","${i.file}",${i.line},"${i.severity}","${i.rule}","${(i.message || '').replace(/"/g, '""')}"`
        )
    ].join('\n');

    const csvPath = path.join(reportsDir, `aegis-report-${jobId}.csv`);
    fs.writeFileSync(csvPath, csvContent);
}

module.exports = { generateExcelReport };
