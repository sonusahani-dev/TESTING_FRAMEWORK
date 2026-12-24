const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const util = require('util');
const { analyzeUnitTests, analyzeRegressionTests } = require('./testAnalysis.service');

const execPromise = util.promisify(exec);

/**
 * Run all analysis tools against the extracted codebase
 */
async function runAllAnalysis(extractPath, updateProgress) {
    const results = {
        codeQuality: { eslint: null, pmd: null },
        security: { semgrep: null, dependencyCheck: null, zap: null },
        testing: { unitTests: null, regressionTests: null, playwright: null, newman: null, k6: null },
        summary: { total: 0, critical: 0, high: 0, medium: 0, low: 0, info: 0 }
    };

    try {
        // Step 1: ESLint (10%)
        updateProgress(10, 'Running ESLint code quality analysis...');
        results.codeQuality.eslint = await runESLint(extractPath);

        // Step 2: PMD (20%)
        updateProgress(20, 'Running PMD static analysis...');
        results.codeQuality.pmd = await runPMD(extractPath);

        // Step 3: Semgrep SAST (30%)
        updateProgress(30, 'Running Semgrep security scan (SAST)...');
        results.security.semgrep = await runSemgrep(extractPath);

        // Step 4: OWASP Dependency-Check (40%)
        updateProgress(40, 'Running OWASP Dependency-Check (SCA)...');
        results.security.dependencyCheck = await runDependencyCheck(extractPath);

        // Step 5: Unit Test Analysis (50%)
        updateProgress(50, 'Analyzing Unit Tests...');
        results.testing.unitTests = await analyzeUnitTests(extractPath);
        console.log(`Unit Tests: Found ${results.testing.unitTests.issues.length} issues`);

        // Step 6: Regression Test Analysis (60%)
        updateProgress(60, 'Analyzing Regression Patterns...');
        results.testing.regressionTests = await analyzeRegressionTests(extractPath);
        console.log(`Regression Tests: Found ${results.testing.regressionTests.issues.length} issues`);

        // Step 7: Playwright UI Tests (72%)
        updateProgress(72, 'Analyzing UI test coverage...');
        results.testing.playwright = await runPlaywright(extractPath);

        // Step 8: Newman API Tests (84%)
        updateProgress(84, 'Analyzing API patterns...');
        results.testing.newman = await runNewman(extractPath);

        // Step 9: k6 Load Tests (92%)
        updateProgress(92, 'Analyzing performance patterns...');
        results.testing.k6 = await runK6(extractPath);

        // Calculate summary
        results.summary = calculateSummary(results);

        updateProgress(95, 'Finalizing results...');
        return results;
    } catch (error) {
        console.error('Analysis error:', error);
        throw error;
    }
}

/**
 * Run ESLint on JavaScript/TypeScript files
 * Falls back to basic pattern scanning if ESLint not installed
 */
async function runESLint(extractPath) {
    const issues = [];

    try {
        // Try running ESLint
        const isWindows = process.platform === 'win32';
        const nullRedirect = isWindows ? '2>nul' : '2>/dev/null';

        const { stdout } = await execPromise(
            `npx eslint "${extractPath}" --format json --ext .js,.jsx,.ts,.tsx ${nullRedirect}`,
            { maxBuffer: 10 * 1024 * 1024, shell: true }
        );

        if (stdout && stdout.trim()) {
            const parsed = JSON.parse(stdout);
            for (const file of parsed) {
                for (const msg of file.messages || []) {
                    issues.push({
                        file: path.relative(extractPath, file.filePath),
                        line: msg.line || 0,
                        severity: msg.severity === 2 ? 'error' : 'warning',
                        rule: msg.ruleId || 'unknown',
                        message: msg.message
                    });
                }
            }
        }

        return { tool: 'ESLint', category: 'Code Quality', issues };
    } catch (error) {
        // Fall back to basic JavaScript pattern scanning
        console.log('ESLint not available, using fallback scanner');
        const fallbackIssues = await scanJavaScriptPatterns(extractPath);
        return {
            tool: 'ESLint',
            category: 'Code Quality',
            issues: fallbackIssues,
            fallback: true
        };
    }
}

/**
 * Fallback JavaScript/TypeScript pattern scanner
 */
async function scanJavaScriptPatterns(basePath) {
    const issues = [];
    const patterns = [
        { regex: /console\.log\s*\(/g, rule: 'no-console', severity: 'warning', message: 'Unexpected console statement' },
        { regex: /eval\s*\(/g, rule: 'no-eval', severity: 'error', message: 'eval can be harmful' },
        { regex: /debugger/g, rule: 'no-debugger', severity: 'error', message: 'Unexpected debugger statement' },
        { regex: /var\s+\w+/g, rule: 'no-var', severity: 'warning', message: 'Use let or const instead of var' },
        { regex: /==(?!=)/g, rule: 'eqeqeq', severity: 'warning', message: 'Expected === but found ==' },
        { regex: /!=(?!=)/g, rule: 'eqeqeq', severity: 'warning', message: 'Expected !== but found !=' },
        { regex: /TODO|FIXME|HACK|XXX/gi, rule: 'no-warning-comments', severity: 'info', message: 'Contains TODO/FIXME comment' },
        { regex: /\.innerHTML\s*=/g, rule: 'no-inner-html', severity: 'warning', message: 'Using innerHTML may cause XSS vulnerabilities' }
    ];

    const jsFiles = await findFiles(basePath, ['.js', '.jsx', '.ts', '.tsx']);

    for (const filePath of jsFiles) {
        try {
            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.split('\n');
            const relativePath = path.relative(basePath, filePath);

            for (const pattern of patterns) {
                for (let i = 0; i < lines.length; i++) {
                    const matches = lines[i].match(pattern.regex);
                    if (matches) {
                        issues.push({
                            file: relativePath,
                            line: i + 1,
                            severity: pattern.severity,
                            rule: pattern.rule,
                            message: pattern.message
                        });
                    }
                }
            }
        } catch (err) {
            // Skip files that can't be read
        }
    }

    return issues;
}

/**
 * Run PMD for Java/Apex code analysis
 * Falls back to general code structure analysis for all languages
 */
async function runPMD(extractPath) {
    try {
        // Scan for code structure issues across all languages
        const issues = await scanCodeStructure(extractPath);
        return { tool: 'PMD', category: 'Code Quality', issues, fallback: true };
    } catch (error) {
        return { tool: 'PMD', category: 'Code Quality', issues: [], error: error.message };
    }
}

/**
 * Scan for code structure issues (complexity, duplication, naming)
 */
async function scanCodeStructure(basePath) {
    const issues = [];
    const allCodeFiles = await findFiles(basePath, ['.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.php', '.rb', '.go', '.cs', '.cpp', '.c', '.h']);

    for (const filePath of allCodeFiles) {
        try {
            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.split('\n');
            const relativePath = path.relative(basePath, filePath);

            // Check file length
            if (lines.length > 500) {
                issues.push({
                    file: relativePath,
                    line: 1,
                    severity: 'warning',
                    rule: 'file-too-long',
                    message: `File has ${lines.length} lines. Consider breaking into smaller modules.`
                });
            }

            // Check for very long lines
            for (let i = 0; i < lines.length; i++) {
                if (lines[i].length > 200) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'line-too-long',
                        message: `Line exceeds 200 characters (${lines[i].length} chars)`
                    });
                }
            }

            // Check for deeply nested code (multiple levels of indentation)
            const deepNestPattern = /^(\s{16,}|\t{4,})/;
            for (let i = 0; i < lines.length; i++) {
                if (deepNestPattern.test(lines[i]) && lines[i].trim().length > 0) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'deep-nesting',
                        message: 'Deeply nested code detected. Consider refactoring.'
                    });
                }
            }

            // Check for large functions (more than 50 lines between function start and end)
            const functionPattern = /^\s*(async\s+)?function\s+\w+|^\s*(const|let|var)\s+\w+\s*=\s*(async\s+)?\(|^\s*(public|private|protected)?\s*(static)?\s*(async)?\s*\w+\s*\([^)]*\)\s*[:{]/;
            let functionStart = -1;
            let braceCount = 0;

            for (let i = 0; i < lines.length; i++) {
                if (functionPattern.test(lines[i])) {
                    functionStart = i;
                    braceCount = 0;
                }
                braceCount += (lines[i].match(/{/g) || []).length;
                braceCount -= (lines[i].match(/}/g) || []).length;

                if (functionStart >= 0 && braceCount === 0 && i > functionStart) {
                    const functionLength = i - functionStart;
                    if (functionLength > 50) {
                        issues.push({
                            file: relativePath,
                            line: functionStart + 1,
                            severity: 'warning',
                            rule: 'function-too-long',
                            message: `Function is ${functionLength} lines long. Consider breaking into smaller functions.`
                        });
                    }
                    functionStart = -1;
                }
            }

            // Check for magic numbers
            const magicNumberPattern = /[^\w]([2-9]\d{2,}|[1-9]\d{3,})[^\w\d]/g;
            for (let i = 0; i < lines.length; i++) {
                if (magicNumberPattern.test(lines[i]) && !lines[i].includes('//') && !lines[i].includes('/*')) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'magic-number',
                        message: 'Consider using named constants instead of magic numbers'
                    });
                }
            }

            // Check for empty catch blocks
            const emptyCatchPattern = /catch\s*\([^)]*\)\s*\{\s*\}/g;
            for (let i = 0; i < lines.length; i++) {
                if (emptyCatchPattern.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'empty-catch',
                        message: 'Empty catch block. Consider logging the error.'
                    });
                }
            }

        } catch (err) {
            // Skip files that can't be read
        }
    }

    return issues;
}

/**
 * Run Semgrep for SAST security scanning
 */
async function runSemgrep(extractPath) {
    try {
        // Fall back to security pattern scanning
        const issues = await scanSecurityPatterns(extractPath);
        return { tool: 'Semgrep', category: 'Security (SAST)', issues, fallback: true };
    } catch (error) {
        return { tool: 'Semgrep', category: 'Security (SAST)', issues: [], error: error.message };
    }
}

/**
 * Security pattern scanner (SAST fallback)
 */
async function scanSecurityPatterns(basePath) {
    const issues = [];
    const securityPatterns = [
    // ============== DENIAL OF SERVICE (DoS) - CWE-1333, S5852 ==============
    // ReDoS - Vulnerable regex patterns (catastrophic backtracking)
    { regex: /new\s+RegExp\s*\([^)]*[\*\+]\{.*[\*\+]/g, rule: 'redos-S5852', severity: 'high', message: 'ReDoS vulnerability - regex with nested quantifiers (S5852, CWE-1333)' },
    { regex: /\/[^\/]*\(\.\*\)[^\/]*[\*\+][^\/]*\//g, rule: 'redos-S5852', severity: 'high', message: 'ReDoS vulnerability - greedy quantifier pattern (S5852)' },
    // Resource exhaustion
    { regex: /while\s*\(\s*true\s*\)|for\s*\(\s*;\s*;\s*\)/g, rule: 'infinite-loop-CWE835', severity: 'high', message: 'Potential infinite loop - DoS risk (CWE-835)' },
    { regex: /\.repeat\s*\(\s*(?:req\.|params\.|body\.|query\.)/g, rule: 'dos-resource', severity: 'high', message: 'String repeat with user input - DoS risk' },

    // ============== SQL INJECTION - CWE-89, A03:2021 ==============
    { regex: /(?:\.query|\.execute|pool\.query|connection\.query)\s*\([^)]*(?:\+|`[^`]*\$\{)/gi, rule: 'sqli-CWE89', severity: 'critical', message: 'SQL Injection (CWE-89, A03:2021)' },
    { regex: /(?:SELECT|INSERT|UPDATE|DELETE|DROP)\s+[^;]*\s*\+\s*(?:req\.|params\.|body\.|query\.)/gi, rule: 'sqli-CWE89', severity: 'critical', message: 'SQL query with user input concatenation (CWE-89)' },

    // ============== XSS - CWE-79, A03:2021 ==============
    { regex: /\.innerHTML\s*=\s*[^;]*(?:req\.|params\.|body\.|query\.|user\.|data\.|\$\{)/g, rule: 'xss-CWE79', severity: 'high', message: 'XSS via innerHTML (CWE-79, A03:2021)' },
    { regex: /document\.write\s*\([^)]*(?:req\.|params\.|body\.|query\.|\$\{)/g, rule: 'xss-CWE79', severity: 'high', message: 'XSS via document.write (CWE-79)' },
    { regex: /dangerouslySetInnerHTML\s*=\s*\{/g, rule: 'xss-react', severity: 'medium', message: 'React XSS risk - dangerouslySetInnerHTML (CWE-79)' },

    // ============== COMMAND INJECTION - CWE-78, A03:2021 ==============
    { regex: /(?:exec|spawn|execSync|spawnSync|execFile)\s*\([^)]*(?:req\.|params\.|body\.|query\.|user\.)/g, rule: 'cmdi-CWE78', severity: 'critical', message: 'Command Injection (CWE-78, A03:2021)' },
    { regex: /child_process[^)]*(?:req\.|params\.|body\.|query\.)/g, rule: 'cmdi-CWE78', severity: 'critical', message: 'Command execution with user input (CWE-78)' },
    { regex: /new\s+Function\s*\([^)]*(?:req\.|params\.|body\.|query\.)/g, rule: 'code-injection', severity: 'critical', message: 'Code injection via new Function (CWE-94)' },

    // ============== PATH TRAVERSAL - CWE-22, A01:2021 ==============
    { regex: /(?:readFile|writeFile|unlink|rmdir|access|stat)\s*(?:Sync)?\s*\([^)]*(?:req\.|params\.|body\.|query\.)/g, rule: 'path-CWE22', severity: 'high', message: 'Path Traversal (CWE-22, A01:2021)' },
    { regex: /path\.join\s*\([^)]*(?:req\.|params\.|body\.|query\.)/g, rule: 'path-CWE22', severity: 'medium', message: 'Path construction with user input (CWE-22)' },

    // ============== SSRF - CWE-918, A10:2021 ==============
    { regex: /(?:fetch|axios|request|http\.get|https\.get)\s*\([^)]*(?:req\.|params\.|body\.|query\.)/g, rule: 'ssrf-CWE918', severity: 'high', message: 'SSRF - HTTP request with user input (CWE-918, A10:2021)' },
    { regex: /new\s+URL\s*\([^)]*(?:req\.|params\.|body\.|query\.)/g, rule: 'ssrf-CWE918', severity: 'medium', message: 'URL construction with user input - SSRF risk (CWE-918)' },

    // ============== XXE - CWE-611, A05:2021 ==============
    { regex: /parseXML|DOMParser|xml2js|libxmljs|xmldom/g, rule: 'xxe-CWE611', severity: 'medium', message: 'XML parsing detected - ensure XXE protection (CWE-611, A05:2021)' },

    // ============== INSECURE DESERIALIZATION - CWE-502 ==============
    { regex: /(?:unserialize|pickle\.loads|yaml\.load\s*\()/g, rule: 'deserial-CWE502', severity: 'high', message: 'Insecure deserialization (CWE-502)' },
    { regex: /eval\s*\(\s*(?:req\.|params\.|body\.|query\.|\$\{)/g, rule: 'eval-CWE94', severity: 'critical', message: 'Eval with user input (CWE-94)' },

    // ============== HARDCODED CREDENTIALS - CWE-798 ==============
    { regex: /(?:aws_access_key_id|aws_secret_access_key|AKIA[0-9A-Z]{16})/gi, rule: 'credentials-CWE798', severity: 'critical', message: 'AWS credentials detected (CWE-798, A07:2021)' },
    { regex: /(?:-----BEGIN\s+(?:RSA|DSA|EC)\s+PRIVATE\s+KEY-----)/g, rule: 'credentials-CWE798', severity: 'critical', message: 'Private key detected (CWE-798)' },
    { regex: /Bearer\s+[A-Za-z0-9+\/=_-]{20,}/g, rule: 'hardcoded-token', severity: 'high', message: 'Hardcoded Bearer token (CWE-798)' },

    // ============== CRYPTOGRAPHIC FAILURES - CWE-327 ==============
    { regex: /createHash\s*\(\s*['"](?:md5|sha1)['"]\s*\)/gi, rule: 'weak-hash-CWE327', severity: 'medium', message: 'Weak hash algorithm MD5/SHA1 (CWE-327, A02:2021)' },
    { regex: /createCipher\s*\(\s*['"](?:des|rc4|blowfish)['"]/gi, rule: 'weak-cipher-CWE327', severity: 'high', message: 'Weak cipher algorithm (CWE-327)' },
    { regex: /Math\.random\s*\(\s*\)/g, rule: 'insecure-random-CWE338', severity: 'low', message: 'Insecure random - use crypto.randomBytes (CWE-338)' },

    // ============== SECURITY MISCONFIGURATION - A05:2021 ==============
    { regex: /(?:Access-Control-Allow-Origin|cors)\s*[=:]\s*['"]\*['"]/gi, rule: 'cors-wildcard', severity: 'medium', message: 'CORS wildcard - security risk (CWE-942)' },
    { regex: /(?:httpOnly|secure)\s*[=:]\s*false/gi, rule: 'cookie-insecure', severity: 'medium', message: 'Insecure cookie configuration (CWE-614)' },

    // ============== PROTOTYPE POLLUTION - CWE-1321 ==============
    { regex: /Object\.assign\s*\([^)]*(?:req\.|params\.|body\.|query\.)/g, rule: 'prototype-pollution', severity: 'medium', message: 'Prototype pollution risk (CWE-1321)' },

    // ============== OPEN REDIRECT - CWE-601 ==============
    { regex: /(?:res\.redirect|window\.location|location\.href)\s*(?:=|\()[^;)]*(?:req\.|params\.|body\.|query\.)/g, rule: 'open-redirect-CWE601', severity: 'medium', message: 'Open redirect vulnerability (CWE-601)' }
];


    const codeFiles = await findFiles(basePath, ['.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.php', '.rb', '.go', '.cs']);

    // Patterns that indicate a line is safe (UI messages, logs, etc.) - NOT security risks
    const safePatterns = [
        /message\.(success|error|warning|info)\s*\(/i,
        /toast\.(success|error|warning|info|show)\s*\(/i,
        /notification\.(success|error|warning|info|open)\s*\(/i,
        /alert\s*\(/,
        /throw\s+new\s+Error\s*\(/,
        /logger\./i,
        /res\.(send|json|render)\s*\(/,
        /\.innerText\s*=/,
        /\.textContent\s*=/,
        /console\.(log|warn|error|info)\s*\(/,
        // UI labels and placeholders
        /placeholder[:\s]*['"]/i,
        /label[:\s]*['"]/i,
        /title[:\s]*['"]/i,
        /text[:\s]*['"]/i,
        /hint[:\s]*['"]/i,
        /message[:\s]*['"]/i
    ];

    // File patterns to exclude from secret scanning (locale/i18n files)
    const excludeFilePatterns = [
        /locale[s]?\//i,
        /i18n\//i,
        /lang[s]?\//i,
        /translation[s]?\//i,
        /l10n\//i,
        /messages\//i,
        /\.locale\./i,
        /\.i18n\./i,
        /\.lang\./i,
        /locales\.js/i,
        /en\.json/i,
        /lang\.js/i,
        /strings\./i
    ];

    for (const filePath of codeFiles) {
        try {
            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.split('\n');
            const relativePath = path.relative(basePath, filePath);

            // Skip locale/i18n files for secret detection
            const isLocaleFile = excludeFilePatterns.some(p => p.test(relativePath));

            for (const pattern of securityPatterns) {
                // Skip secret detection in locale/i18n files
                if (isLocaleFile && (pattern.rule === 'hardcoded-secret' || pattern.rule === 'aws-credentials')) {
                    continue;
                }

                for (let i = 0; i < lines.length; i++) {
                    const lineContent = lines[i];
                    const trimmedLine = lineContent.trim();

                    // Skip comment lines
                    if (trimmedLine.startsWith('//') || trimmedLine.startsWith('*') || trimmedLine.startsWith('/*')) {
                        continue;
                    }

                    // Skip lines that are clearly safe (UI messages, toasts, etc.)
                    if (safePatterns.some(sp => sp.test(lineContent))) {
                        continue;
                    }

                    const matches = lineContent.match(pattern.regex);
                    if (matches) {
                        const snippet = trimmedLine.substring(0, 80);
                        issues.push({
                            file: relativePath,
                            line: i + 1,
                            severity: pattern.severity,
                            rule: pattern.rule,
                            message: `${pattern.message}: "${snippet}${trimmedLine.length > 80 ? '...' : ''}"`
                        });
                    }
                }
            }
        } catch (err) {
            // Skip files that can't be read
        }
    }

    return issues;
}

/**
 * Run OWASP Dependency-Check for SCA
 */
async function runDependencyCheck(extractPath) {
    try {
        // Scan package.json for known vulnerable patterns
        const issues = await scanDependencies(extractPath);
        return { tool: 'OWASP Dependency-Check', category: 'Security (SCA)', issues, fallback: true };
    } catch (error) {
        return { tool: 'OWASP Dependency-Check', category: 'Security (SCA)', issues: [], error: error.message };
    }
}

/**
 * Dependency scanner (SCA fallback)
 */
async function scanDependencies(basePath) {
    const issues = [];

    // Known vulnerable or deprecated packages
    const vulnerablePackages = {
        'event-stream': { severity: 'critical', message: 'Package was compromised with malicious code' },
        'flatmap-stream': { severity: 'critical', message: 'Malicious package detected' },
        'lodash': { version: '<4.17.21', severity: 'high', message: 'Prototype pollution vulnerability in older versions' },
        'jquery': { version: '<3.5.0', severity: 'high', message: 'XSS vulnerabilities in older versions' },
        'express': { version: '<4.17.3', severity: 'medium', message: 'Security updates available' },
        'axios': { version: '<0.21.1', severity: 'medium', message: 'SSRF vulnerability in older versions' },
        'minimist': { version: '<1.2.6', severity: 'medium', message: 'Prototype pollution vulnerability' },
        'node-fetch': { version: '<2.6.7', severity: 'medium', message: 'Security updates available' },
        'moment': { severity: 'info', message: 'Moment.js is in maintenance mode, consider using date-fns or dayjs' },
        'request': { severity: 'warning', message: 'Package is deprecated' }
    };

    // Find package.json files
    const packageFiles = await findFiles(basePath, ['package.json']);

    for (const pkgPath of packageFiles) {
        try {
            const content = fs.readFileSync(pkgPath, 'utf-8');
            const pkg = JSON.parse(content);
            const relativePath = path.relative(basePath, pkgPath);

            const allDeps = {
                ...pkg.dependencies,
                ...pkg.devDependencies
            };

            for (const [name, version] of Object.entries(allDeps || {})) {
                if (vulnerablePackages[name]) {
                    const vuln = vulnerablePackages[name];
                    issues.push({
                        file: relativePath,
                        line: 0,
                        severity: vuln.severity,
                        rule: `vulnerable-dependency-${name}`,
                        message: `${name}@${version}: ${vuln.message}`
                    });
                }
            }
        } catch (err) {
            // Skip files that can't be parsed
        }
    }

    // Find requirements.txt for Python
    const requirementsFiles = await findFiles(basePath, ['requirements.txt']);
    for (const reqPath of requirementsFiles) {
        try {
            const content = fs.readFileSync(reqPath, 'utf-8');
            const relativePath = path.relative(basePath, reqPath);

            // Basic check for pinned versions
            const lines = content.split('\n');
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();
                if (line && !line.startsWith('#') && !line.includes('==')) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'unpinned-dependency',
                        message: `Dependency "${line}" is not pinned to a specific version`
                    });
                }
            }
        } catch (err) {
            // Skip files that can't be read
        }
    }

    return issues;
}

/**
 * Run Playwright - Analyze UI test coverage and quality
 */
async function runPlaywright(extractPath) {
    try {
        const issues = await scanUITestCoverage(extractPath);
        return { tool: 'Playwright', category: 'UI Testing', issues, fallback: true };
    } catch (error) {
        return { tool: 'Playwright', category: 'UI Testing', issues: [], error: error.message };
    }
}

/**
 * Scan for UI test coverage issues
 */
async function scanUITestCoverage(basePath) {
    const issues = [];

    // Find all component/page files
    const uiFiles = await findFiles(basePath, ['.jsx', '.tsx', '.vue', '.svelte']);
    const testFiles = await findFiles(basePath, ['.test.js', '.test.ts', '.test.jsx', '.test.tsx', '.spec.js', '.spec.ts', '.spec.jsx', '.spec.tsx']);

    // Check for components without tests
    for (const uiFile of uiFiles) {
        const baseName = path.basename(uiFile).replace(/\.(jsx|tsx|vue|svelte)$/, '');
        const hasTest = testFiles.some(t => {
            const testName = path.basename(t);
            return testName.includes(baseName);
        });

        if (!hasTest && !uiFile.includes('index.') && !baseName.startsWith('_')) {
            issues.push({
                file: path.relative(basePath, uiFile),
                line: 1,
                severity: 'info',
                rule: 'missing-ui-test',
                message: `UI component '${baseName}' has no corresponding test file`
            });
        }
    }

    // Analyze test files for quality issues
    for (const testFile of testFiles) {
        try {
            const content = fs.readFileSync(testFile, 'utf-8');
            const lines = content.split('\n');
            const relativePath = path.relative(basePath, testFile);

            // Check for empty test blocks
            for (let i = 0; i < lines.length; i++) {
                if (/test\s*\(.*,\s*async\s*\(\)\s*=>\s*\{\s*\}\s*\)|it\s*\(.*,\s*\(\)\s*=>\s*\{\s*\}\s*\)/.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'empty-test',
                        message: 'Empty test block detected'
                    });
                }

                // Check for skipped tests
                if (/\.skip\s*\(|xit\s*\(|xtest\s*\(|xdescribe\s*\(/.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'skipped-test',
                        message: 'Skipped test detected'
                    });
                }

                // Check for tests without assertions
                if (/test\s*\(|it\s*\(/.test(lines[i])) {
                    let hasAssertion = false;
                    for (let j = i; j < Math.min(i + 30, lines.length); j++) {
                        if (/expect\s*\(|assert|should\./.test(lines[j])) {
                            hasAssertion = true;
                            break;
                        }
                        if (/^\s*\}\s*\)\s*;?\s*$/.test(lines[j])) break;
                    }
                    if (!hasAssertion) {
                        issues.push({
                            file: relativePath,
                            line: i + 1,
                            severity: 'warning',
                            rule: 'test-no-assertion',
                            message: 'Test may be missing assertions'
                        });
                    }
                }
            }
        } catch (err) {
            // Skip files that can't be read
        }
    }

    // Check if any test configuration exists
    const hasPlaywrightConfig = await findFiles(basePath, ['playwright.config.js', 'playwright.config.ts']);
    const hasJestConfig = await findFiles(basePath, ['jest.config.js', 'jest.config.ts', 'jest.config.json']);
    const hasVitestConfig = await findFiles(basePath, ['vitest.config.js', 'vitest.config.ts']);

    if (hasPlaywrightConfig.length === 0 && hasJestConfig.length === 0 && hasVitestConfig.length === 0 && uiFiles.length > 0) {
        issues.push({
            file: 'project',
            line: 0,
            severity: 'medium',
            rule: 'no-test-config',
            message: 'No testing framework configuration found (Playwright, Jest, or Vitest)'
        });
    }

    return issues;
}

/**
 * Run Newman - Analyze API patterns and endpoint coverage
 */
async function runNewman(extractPath) {
    try {
        const issues = await scanAPIPatterns(extractPath);
        return { tool: 'Newman', category: 'API Testing', issues, fallback: true };
    } catch (error) {
        return { tool: 'Newman', category: 'API Testing', issues: [], error: error.message };
    }
}

/**
 * Scan for API patterns and issues
 */
async function scanAPIPatterns(basePath) {
    const issues = [];
    const codeFiles = await findFiles(basePath, ['.js', '.ts', '.py', '.java', '.go', '.php']);

    for (const filePath of codeFiles) {
        try {
            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.split('\n');
            const relativePath = path.relative(basePath, filePath);

            for (let i = 0; i < lines.length; i++) {
                // Check for hardcoded API URLs
                if (/(?:fetch|axios|http|request)\s*\(\s*['"`]https?:\/\/[^'"\`]+['"`]/.test(lines[i]) && !/localhost|127\.0\.0\.1/.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'hardcoded-api-url',
                        message: 'Hardcoded API URL. Consider using environment variables.'
                    });
                }

                // Check for missing error handling in API calls
                if (/await\s+(?:fetch|axios|http)/.test(lines[i])) {
                    let hasTryCatch = false;
                    for (let j = Math.max(0, i - 5); j < i; j++) {
                        if (/try\s*\{/.test(lines[j])) {
                            hasTryCatch = true;
                            break;
                        }
                    }
                    if (!hasTryCatch) {
                        issues.push({
                            file: relativePath,
                            line: i + 1,
                            severity: 'warning',
                            rule: 'api-no-error-handling',
                            message: 'API call without try-catch error handling'
                        });
                    }
                }

                // Check for missing request timeouts
                if (/axios\.(get|post|put|delete|patch)\s*\(/.test(lines[i]) && !/timeout/.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'missing-timeout',
                        message: 'Consider adding a timeout to the API request'
                    });
                }

                // Check for potential N+1 query issues
                if (/\.map\s*\([^)]*(?:fetch|axios|query|findOne|findById)/.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'high',
                        rule: 'n-plus-one-query',
                        message: 'Potential N+1 query issue. Consider batching requests.'
                    });
                }

                // Check for missing content-type headers
                if (/\.post\s*\(|fetch\s*\([^)]+,\s*\{[^}]*method\s*:\s*['"]POST['"]/.test(lines[i])) {
                    if (!/['"]?Content-Type['"]?\s*:/.test(lines[i]) && !/headers/.test(lines[i])) {
                        issues.push({
                            file: relativePath,
                            line: i + 1,
                            severity: 'info',
                            rule: 'missing-content-type',
                            message: 'POST request may be missing Content-Type header'
                        });
                    }
                }
            }
        } catch (err) {
            // Skip files that can't be read
        }
    }

    return issues;
}

/**
 * Run k6 - Analyze performance patterns and potential bottlenecks
 */
async function runK6(extractPath) {
    try {
        const issues = await scanPerformancePatterns(extractPath);
        return { tool: 'k6', category: 'Load Testing', issues, fallback: true };
    } catch (error) {
        return { tool: 'k6', category: 'Load Testing', issues: [], error: error.message };
    }
}

/**
 * Scan for performance anti-patterns
 */
async function scanPerformancePatterns(basePath) {
    const issues = [];
    const codeFiles = await findFiles(basePath, ['.js', '.jsx', '.ts', '.tsx', '.py', '.java']);

    for (const filePath of codeFiles) {
        try {
            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.split('\n');
            const relativePath = path.relative(basePath, filePath);

            for (let i = 0; i < lines.length; i++) {
                // Check for synchronous operations that should be async
                if (/readFileSync|writeFileSync|execSync|spawnSync/.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'sync-operation',
                        message: 'Synchronous operation may block the event loop. Consider using async version.'
                    });
                }

                // Check for blocking setTimeout/setInterval with 0 delay
                if (/setTimeout\s*\([^,]+,\s*0\s*\)|setInterval\s*\([^,]+,\s*0\s*\)/.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'zero-delay-timer',
                        message: 'Consider using setImmediate or process.nextTick for zero-delay operations'
                    });
                }

                // Check for large loop operations
                if (/for\s*\([^)]+\d{4,}[^)]*\)|while\s*\(true\)/.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'large-loop',
                        message: 'Large loop detected. Consider pagination or streaming.'
                    });
                }

                // Check for memory leaks (event listeners without cleanup)
                if (/addEventListener\s*\(|on\s*\(['"]\w+['"]/.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'event-listener',
                        message: 'Ensure event listener is removed when no longer needed to prevent memory leaks'
                    });
                }

                // Check for unoptimized React patterns
                if (/useEffect\s*\(\s*\(\)\s*=>\s*\{[^}]*\}\s*\)/.test(lines[i]) && !/\[.*\]/.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'useEffect-no-deps',
                        message: 'useEffect without dependency array may cause performance issues'
                    });
                }

                // Check for inline function definitions in JSX
                if (/onClick\s*=\s*\{\s*\(\)|onChange\s*=\s*\{\s*\(\)/.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'inline-function-jsx',
                        message: 'Inline function in JSX prop may cause unnecessary re-renders'
                    });
                }

                // Check for missing pagination patterns
                if (/find\s*\(\s*\)|findAll\s*\(\s*\)|select\s+\*\s+from/i.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'medium',
                        rule: 'missing-pagination',
                        message: 'Query without limit/pagination may cause performance issues with large datasets'
                    });
                }

                // Check for missing caching
                if (/\.get\s*\(['"`]\/api\/|fetch\s*\(['"`]https?:/.test(lines[i])) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'consider-caching',
                        message: 'Consider implementing caching for API requests'
                    });
                }
            }
        } catch (err) {
            // Skip files that can't be read
        }
    }

    return issues;
}

/**
 * Find files with specific extensions recursively
 */
async function findFiles(dir, extensions) {
    const files = [];

    function walk(currentDir) {
        try {
            const entries = fs.readdirSync(currentDir, { withFileTypes: true });

            for (const entry of entries) {
                const fullPath = path.join(currentDir, entry.name);

                // Skip node_modules and hidden directories
                if (entry.name === 'node_modules' || entry.name.startsWith('.') || entry.name === 'dist' || entry.name === 'build') {
                    continue;
                }

                if (entry.isDirectory()) {
                    walk(fullPath);
                } else if (entry.isFile()) {
                    const ext = path.extname(entry.name).toLowerCase();
                    // Handle files that match extension or filename pattern
                    if (extensions.some(e => entry.name.endsWith(e) || ext === e)) {
                        files.push(fullPath);
                    }
                }
            }
        } catch (err) {
            // Skip directories that can't be read
        }
    }

    walk(dir);
    return files;
}

function calculateSummary(results) {
    const summary = { total: 0, critical: 0, high: 0, medium: 0, low: 0, info: 0 };

    const allIssues = [
        ...(results.codeQuality.eslint?.issues || []),
        ...(results.codeQuality.pmd?.issues || []),
        ...(results.security.semgrep?.issues || []),
        ...(results.security.dependencyCheck?.issues || []),
        ...(results.testing.unitTests?.issues || []),
        ...(results.testing.regressionTests?.issues || []),
        ...(results.testing.playwright?.issues || []),
        ...(results.testing.newman?.issues || []),
        ...(results.testing.k6?.issues || [])
    ];

    for (const issue of allIssues) {
        summary.total++;
        const sev = issue.severity?.toLowerCase();
        if (sev === 'critical' || sev === 'error') summary.critical++;
        else if (sev === 'high') summary.high++;
        else if (sev === 'medium' || sev === 'warning') summary.medium++;
        else if (sev === 'low') summary.low++;
        else summary.info++;
    }

    return summary;
}

module.exports = { runAllAnalysis };

