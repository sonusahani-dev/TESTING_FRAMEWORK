const path = require('path');
const fs = require('fs');

/**
 * Static Test Analysis Service
 * Analyzes test files without executing them
 */

/**
 * Analyze unit test quality and coverage
 */
async function analyzeUnitTests(extractPath) {
    const issues = [];

    // Find all test files
    const testFiles = findTestFiles(extractPath);
    const sourceFiles = findSourceFiles(extractPath);

    console.log(`Found ${testFiles.length} test files and ${sourceFiles.length} source files`);

    // Analyze test-to-source ratio
    if (sourceFiles.length > 0) {
        const ratio = testFiles.length / sourceFiles.length;
        if (ratio < 0.3) {
            issues.push({
                file: 'project',
                line: 0,
                severity: 'high',
                rule: 'low-test-coverage',
                message: `Low test coverage: Only ${testFiles.length} test files for ${sourceFiles.length} source files (${Math.round(ratio * 100)}% ratio)`
            });
        } else if (ratio < 0.5) {
            issues.push({
                file: 'project',
                line: 0,
                severity: 'medium',
                rule: 'moderate-test-coverage',
                message: `Moderate test coverage: ${testFiles.length} test files for ${sourceFiles.length} source files (${Math.round(ratio * 100)}% ratio)`
            });
        }
    }

    // Analyze each test file for test quality issues
    for (const testFile of testFiles) {
        try {
            const content = fs.readFileSync(testFile, 'utf-8');
            const lines = content.split('\n');
            const relativePath = path.relative(extractPath, testFile);

            // Count test cases
            const testCount = countTestCases(content);
            const assertionCount = countAssertions(content);

            if (testCount === 0) {
                issues.push({
                    file: relativePath,
                    line: 1,
                    severity: 'warning',
                    rule: 'empty-test-file',
                    message: 'Test file contains no test cases'
                });
            }

            // Check assertion ratio
            if (testCount > 0 && assertionCount / testCount < 1) {
                issues.push({
                    file: relativePath,
                    line: 1,
                    severity: 'warning',
                    rule: 'low-assertion-count',
                    message: `Low assertion count: ${assertionCount} assertions for ${testCount} tests`
                });
            }

            // Analyze test quality issues
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];

                // Skip comments
                if (line.trim().startsWith('//') || line.trim().startsWith('*')) continue;

                // Check for skipped tests
                if (/\.skip\s*\(|xit\s*\(|xtest\s*\(|xdescribe\s*\(|@Ignore|@Disabled|pytest\.mark\.skip/.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'skipped-test',
                        message: 'Skipped test detected - tests should be fixed or removed'
                    });
                }

                // Check for console.log in tests
                if (/console\.(log|warn|error)\s*\(/.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'console-in-test',
                        message: 'Console statement in test file'
                    });
                }

                // Check for hardcoded timeouts
                if (/setTimeout\s*\(|\.timeout\s*\(\s*\d{4,}/.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'hardcoded-timeout',
                        message: 'Hardcoded timeout in test - may cause flaky tests'
                    });
                }
            }
        } catch (err) {
            // Skip unreadable files
        }
    }

    // ANALYZE SOURCE FILES FOR TESTABILITY ISSUES
    for (const sourceFile of sourceFiles) {
        try {
            const content = fs.readFileSync(sourceFile, 'utf-8');
            const lines = content.split('\n');
            const relativePath = path.relative(extractPath, sourceFile);

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];

                // Skip comments
                if (line.trim().startsWith('//') || line.trim().startsWith('*')) continue;

                // Check for hardcoded dependencies (makes mocking difficult)
                if (/require\s*\(['"](https?:|\/|\.\.\/\.\.\/)/.test(line) ||
                    /import\s+.*from\s+['"](https?:)/.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'hardcoded-dependency',
                        message: 'Hardcoded external dependency - difficult to mock in tests'
                    });
                }

                // Check for global state modification
                if (/\b(global|window|document)\.\w+\s*=/.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'global-state-mutation',
                        message: 'Global state mutation - makes tests unpredictable'
                    });
                }

                // Check for singleton patterns
                if (/getInstance\s*\(\)|let\s+instance\s*=\s*null|static\s+instance/.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'singleton-pattern',
                        message: 'Singleton pattern - may require special handling in tests'
                    });
                }

                // Check for direct database calls without abstraction
                if (/\.(query|execute|find|create|update|delete)\s*\(/.test(line) &&
                    !/mock|stub|spy|jest|test/i.test(relativePath)) {
                    if (/mysql|postgres|mongo|sequelize|prisma|typeorm/i.test(content.substring(0, 500))) {
                        issues.push({
                            file: relativePath,
                            line: i + 1,
                            severity: 'info',
                            rule: 'direct-db-call',
                            message: 'Direct database call - consider using repository pattern for testability'
                        });
                    }
                }

                // Check for Date.now() or new Date() without injection
                if (/Date\.now\(\)|new Date\(\)/.test(line) && !/mock|test/i.test(relativePath)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'non-deterministic-date',
                        message: 'Non-injectable date usage - may cause time-dependent test failures'
                    });
                }

                // Check for Math.random() without seed
                if (/Math\.random\(\)/.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'non-deterministic-random',
                        message: 'Random value without seed - tests may be non-deterministic'
                    });
                }

                // Check for process.env direct access
                if (/process\.env\./.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'env-variable-access',
                        message: 'Direct env variable access - consider using config injection for tests'
                    });
                }
            }

            // Check for functions that are too long (hard to test)
            const functionMatches = content.match(/(?:function\s+\w+|(?:const|let|var)\s+\w+\s*=\s*(?:async\s+)?(?:\([^)]*\)|[^=])\s*=>|\w+\s*:\s*(?:async\s+)?function)/g);
            if (functionMatches && lines.length > 200) {
                const avgLinesPerFunction = lines.length / (functionMatches.length || 1);
                if (avgLinesPerFunction > 50) {
                    issues.push({
                        file: relativePath,
                        line: 1,
                        severity: 'warning',
                        rule: 'large-functions',
                        message: `File has large functions (avg ${Math.round(avgLinesPerFunction)} lines) - consider breaking down for testability`
                    });
                }
            }
        } catch (err) {
            // Skip unreadable files
        }
    }

    // Check for missing test configuration
    const hasTestConfig = checkTestConfig(extractPath);
    if (!hasTestConfig && testFiles.length === 0) {
        issues.push({
            file: 'project',
            line: 0,
            severity: 'high',
            rule: 'no-test-setup',
            message: 'No test configuration or test files found - consider adding unit tests'
        });
    }

    return {
        tool: 'Unit Tests',
        category: 'Unit Testing',
        issues,
        stats: {
            testFiles: testFiles.length,
            sourceFiles: sourceFiles.length
        }
    };
}

/**
 * Analyze regression testing patterns
 */
async function analyzeRegressionTests(extractPath) {
    const issues = [];

    // Find all source files
    const sourceFiles = findSourceFiles(extractPath);

    for (const filePath of sourceFiles) {
        try {
            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.split('\n');
            const relativePath = path.relative(extractPath, filePath);

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];

                // Check for TODO/FIXME indicating potential bugs
                if (/TODO.*(?:fix|bug|broken|regression)|FIXME|BUG:|HACK:|XXX:/i.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'regression-marker',
                        message: 'Regression marker found - potential bug or incomplete fix'
                    });
                }

                // Check for deprecated function usage
                if (/@deprecated|DEPRECATED/i.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'medium',
                        rule: 'deprecated-usage',
                        message: 'Deprecated code detected - may cause future regressions'
                    });
                }

                // Check for commented out code blocks
                if (/^(\s*)\/\/\s*(if|for|while|function|const|let|var|return|class)\s/.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'commented-code',
                        message: 'Commented out code - may indicate incomplete refactoring'
                    });
                }

                // Check for error suppression
                if (/catch\s*\([^)]*\)\s*\{\s*\}/.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'warning',
                        rule: 'error-suppression',
                        message: 'Empty catch block - may hide regression bugs'
                    });
                }

                // Check for feature flags
                if (/if\s*\([^)]*(?:feature|flag|enabled|disabled|toggle)[^)]*\)/i.test(line)) {
                    issues.push({
                        file: relativePath,
                        line: i + 1,
                        severity: 'info',
                        rule: 'feature-flag',
                        message: 'Feature flag detected - ensure tests cover both states'
                    });
                }
            }
        } catch (err) {
            // Skip unreadable files
        }
    }

    return {
        tool: 'Regression Tests',
        category: 'Regression Analysis',
        issues
    };
}

/**
 * Find all test files recursively
 */
function findTestFiles(dir) {
    const files = [];
    const testPatterns = [
        /\.test\.(js|jsx|ts|tsx)$/,
        /\.spec\.(js|jsx|ts|tsx)$/,
        /_test\.(py|go)$/,
        /Test\.java$/,
        /test_.*\.py$/
    ];

    function walk(currentDir) {
        try {
            const entries = fs.readdirSync(currentDir, { withFileTypes: true });

            for (const entry of entries) {
                if (entry.name === 'node_modules' || entry.name.startsWith('.') ||
                    entry.name === 'dist' || entry.name === 'build') {
                    continue;
                }

                const fullPath = path.join(currentDir, entry.name);

                if (entry.isDirectory()) {
                    walk(fullPath);
                } else if (entry.isFile()) {
                    if (testPatterns.some(p => p.test(entry.name))) {
                        files.push(fullPath);
                    }
                }
            }
        } catch (err) {
            // Skip unreadable directories
        }
    }

    walk(dir);
    return files;
}

/**
 * Find all source files recursively
 */
function findSourceFiles(dir) {
    const files = [];
    const codeExtensions = ['.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.go', '.cs', '.php'];
    const testPatterns = [/\.test\.|\.spec\.|_test\.|Test\.|test_/];

    function walk(currentDir) {
        try {
            const entries = fs.readdirSync(currentDir, { withFileTypes: true });

            for (const entry of entries) {
                if (entry.name === 'node_modules' || entry.name.startsWith('.') ||
                    entry.name === 'dist' || entry.name === 'build' ||
                    entry.name === '__tests__' || entry.name === 'tests' || entry.name === 'test') {
                    continue;
                }

                const fullPath = path.join(currentDir, entry.name);

                if (entry.isDirectory()) {
                    walk(fullPath);
                } else if (entry.isFile()) {
                    const ext = path.extname(entry.name);
                    if (codeExtensions.includes(ext) && !testPatterns.some(p => p.test(entry.name))) {
                        files.push(fullPath);
                    }
                }
            }
        } catch (err) {
            // Skip unreadable directories
        }
    }

    walk(dir);
    return files;
}

/**
 * Count test cases in content
 */
function countTestCases(content) {
    const patterns = [
        /\bit\s*\(/g,
        /\btest\s*\(/g,
        /def\s+test_/g,
        /@Test\b/g
    ];

    let count = 0;
    for (const pattern of patterns) {
        const matches = content.match(pattern);
        if (matches) count += matches.length;
    }
    return count;
}

/**
 * Count assertions in content
 */
function countAssertions(content) {
    const patterns = [
        /\bexpect\s*\(/g,
        /\bassert/gi,
        /\.toBe\s*\(/g,
        /\.toEqual\s*\(/g,
        /\.toHave/g,
        /should\./g
    ];

    let count = 0;
    for (const pattern of patterns) {
        const matches = content.match(pattern);
        if (matches) count += matches.length;
    }
    return count;
}

/**
 * Check for test configuration files
 */
function checkTestConfig(dir) {
    const configFiles = [
        'jest.config.js', 'jest.config.ts', 'jest.config.json',
        'vitest.config.js', 'vitest.config.ts',
        'playwright.config.js', 'playwright.config.ts',
        'pytest.ini', 'pyproject.toml'
    ];

    return configFiles.some(f => fs.existsSync(path.join(dir, f)));
}

module.exports = {
    analyzeUnitTests,
    analyzeRegressionTests
};
