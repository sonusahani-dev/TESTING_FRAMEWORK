const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const util = require('util');

const execPromise = util.promisify(exec);

/**
 * Unit Test Runner Service
 * Handles installation of dependencies and execution of unit tests
 */

/**
 * Install project dependencies
 */
async function installDependencies(extractPath) {
    const results = {
        success: false,
        packageManager: null,
        output: '',
        error: null
    };

    try {
        // Check for package.json (Node.js)
        const packageJsonPath = path.join(extractPath, 'package.json');
        if (fs.existsSync(packageJsonPath)) {
            results.packageManager = 'npm';

            // Check for package-lock.json or yarn.lock
            const hasYarnLock = fs.existsSync(path.join(extractPath, 'yarn.lock'));
            const hasPnpmLock = fs.existsSync(path.join(extractPath, 'pnpm-lock.yaml'));

            let installCmd;
            if (hasPnpmLock) {
                installCmd = 'pnpm install --frozen-lockfile';
                results.packageManager = 'pnpm';
            } else if (hasYarnLock) {
                installCmd = 'yarn install --frozen-lockfile';
                results.packageManager = 'yarn';
            } else {
                installCmd = 'npm install --legacy-peer-deps';
            }

            const { stdout, stderr } = await execPromise(installCmd, {
                cwd: extractPath,
                maxBuffer: 50 * 1024 * 1024,
                timeout: 300000, // 5 minutes timeout
                shell: true
            });

            results.success = true;
            results.output = stdout;
            return results;
        }

        // Check for requirements.txt (Python)
        const requirementsPath = path.join(extractPath, 'requirements.txt');
        if (fs.existsSync(requirementsPath)) {
            results.packageManager = 'pip';

            const { stdout } = await execPromise('pip install -r requirements.txt --quiet', {
                cwd: extractPath,
                maxBuffer: 50 * 1024 * 1024,
                timeout: 300000,
                shell: true
            });

            results.success = true;
            results.output = stdout;
            return results;
        }

        // Check for pom.xml (Maven/Java)
        const pomPath = path.join(extractPath, 'pom.xml');
        if (fs.existsSync(pomPath)) {
            results.packageManager = 'maven';

            const { stdout } = await execPromise('mvn dependency:resolve -q', {
                cwd: extractPath,
                maxBuffer: 50 * 1024 * 1024,
                timeout: 600000, // 10 minutes for Maven
                shell: true
            });

            results.success = true;
            results.output = stdout;
            return results;
        }

        // No dependency file found
        results.success = true;
        results.output = 'No dependency file found';
        return results;

    } catch (error) {
        results.error = error.message;
        return results;
    }
}

/**
 * Run unit tests and return results
 */
async function runUnitTests(extractPath) {
    const testResults = {
        framework: null,
        executed: false,
        passed: 0,
        failed: 0,
        skipped: 0,
        total: 0,
        duration: 0,
        failures: [],
        coverage: null,
        error: null
    };

    try {
        // Check for package.json test scripts
        const packageJsonPath = path.join(extractPath, 'package.json');
        if (fs.existsSync(packageJsonPath)) {
            const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));

            // Check if test script exists
            if (pkg.scripts && pkg.scripts.test && pkg.scripts.test !== 'echo "Error: no test specified" && exit 1') {
                // Detect test framework
                const deps = { ...pkg.dependencies, ...pkg.devDependencies };

                if (deps['jest'] || deps['@jest/core']) {
                    return await runJestTests(extractPath);
                } else if (deps['mocha']) {
                    return await runMochaTests(extractPath);
                } else if (deps['vitest']) {
                    return await runVitestTests(extractPath);
                } else if (deps['ava']) {
                    return await runAvaTests(extractPath);
                } else {
                    // Try generic npm test
                    return await runNpmTest(extractPath);
                }
            }
        }

        // Check for Python tests
        const hasTestDir = fs.existsSync(path.join(extractPath, 'tests')) ||
            fs.existsSync(path.join(extractPath, 'test'));
        const hasPytest = fs.existsSync(path.join(extractPath, 'pytest.ini')) ||
            fs.existsSync(path.join(extractPath, 'setup.cfg')) ||
            fs.existsSync(path.join(extractPath, 'pyproject.toml'));

        if (hasTestDir || hasPytest) {
            return await runPytestTests(extractPath);
        }

        // Check for Maven tests
        const pomPath = path.join(extractPath, 'pom.xml');
        if (fs.existsSync(pomPath)) {
            return await runMavenTests(extractPath);
        }

        testResults.executed = false;
        testResults.error = 'No test framework detected';
        return testResults;

    } catch (error) {
        testResults.error = error.message;
        return testResults;
    }
}

/**
 * Run Jest tests
 */
async function runJestTests(extractPath) {
    const results = createBaseTestResults('Jest');

    try {
        const { stdout, stderr } = await execPromise(
            'npx jest --json --passWithNoTests --forceExit 2>&1 || true',
            {
                cwd: extractPath,
                maxBuffer: 50 * 1024 * 1024,
                timeout: 300000,
                shell: true
            }
        );

        // Parse Jest JSON output
        try {
            // Find JSON in output (Jest outputs JSON at the end)
            const jsonMatch = stdout.match(/\{[\s\S]*"numTotalTests"[\s\S]*\}/);
            if (jsonMatch) {
                const jestOutput = JSON.parse(jsonMatch[0]);

                results.executed = true;
                results.passed = jestOutput.numPassedTests || 0;
                results.failed = jestOutput.numFailedTests || 0;
                results.skipped = jestOutput.numPendingTests || 0;
                results.total = jestOutput.numTotalTests || 0;
                results.duration = jestOutput.testResults?.reduce((acc, t) => acc + (t.endTime - t.startTime), 0) || 0;

                // Extract failures
                if (jestOutput.testResults) {
                    for (const testFile of jestOutput.testResults) {
                        for (const assertion of testFile.assertionResults || []) {
                            if (assertion.status === 'failed') {
                                results.failures.push({
                                    test: assertion.fullName || assertion.title,
                                    file: path.relative(extractPath, testFile.name),
                                    message: assertion.failureMessages?.join('\n') || 'Test failed'
                                });
                            }
                        }
                    }
                }

                // Check for coverage
                if (jestOutput.coverageMap) {
                    results.coverage = calculateCoverage(jestOutput.coverageMap);
                }
            }
        } catch (parseError) {
            results.executed = true;
            results.error = 'Could not parse Jest output';
        }

        return results;
    } catch (error) {
        results.error = error.message;
        return results;
    }
}

/**
 * Run Vitest tests
 */
async function runVitestTests(extractPath) {
    const results = createBaseTestResults('Vitest');

    try {
        const { stdout } = await execPromise(
            'npx vitest run --reporter=json 2>&1 || true',
            {
                cwd: extractPath,
                maxBuffer: 50 * 1024 * 1024,
                timeout: 300000,
                shell: true
            }
        );

        try {
            const jsonMatch = stdout.match(/\{[\s\S]*"numTotalTests"[\s\S]*\}/);
            if (jsonMatch) {
                const output = JSON.parse(jsonMatch[0]);
                results.executed = true;
                results.passed = output.numPassedTests || 0;
                results.failed = output.numFailedTests || 0;
                results.total = output.numTotalTests || 0;
            }
        } catch (parseError) {
            results.executed = true;
        }

        return results;
    } catch (error) {
        results.error = error.message;
        return results;
    }
}

/**
 * Run Mocha tests
 */
async function runMochaTests(extractPath) {
    const results = createBaseTestResults('Mocha');

    try {
        const { stdout } = await execPromise(
            'npx mocha --reporter json 2>&1 || true',
            {
                cwd: extractPath,
                maxBuffer: 50 * 1024 * 1024,
                timeout: 300000,
                shell: true
            }
        );

        try {
            const jsonMatch = stdout.match(/\{[\s\S]*"stats"[\s\S]*\}/);
            if (jsonMatch) {
                const output = JSON.parse(jsonMatch[0]);
                results.executed = true;
                results.passed = output.stats?.passes || 0;
                results.failed = output.stats?.failures || 0;
                results.skipped = output.stats?.pending || 0;
                results.total = output.stats?.tests || 0;
                results.duration = output.stats?.duration || 0;

                // Extract failures
                if (output.failures) {
                    for (const failure of output.failures) {
                        results.failures.push({
                            test: failure.fullTitle || failure.title,
                            file: failure.file || 'unknown',
                            message: failure.err?.message || 'Test failed'
                        });
                    }
                }
            }
        } catch (parseError) {
            results.executed = true;
        }

        return results;
    } catch (error) {
        results.error = error.message;
        return results;
    }
}

/**
 * Run AVA tests
 */
async function runAvaTests(extractPath) {
    const results = createBaseTestResults('AVA');

    try {
        const { stdout } = await execPromise(
            'npx ava --tap 2>&1 || true',
            {
                cwd: extractPath,
                maxBuffer: 50 * 1024 * 1024,
                timeout: 300000,
                shell: true
            }
        );

        // Parse TAP output
        const passMatch = stdout.match(/# pass\s+(\d+)/);
        const failMatch = stdout.match(/# fail\s+(\d+)/);

        results.executed = true;
        results.passed = passMatch ? parseInt(passMatch[1]) : 0;
        results.failed = failMatch ? parseInt(failMatch[1]) : 0;
        results.total = results.passed + results.failed;

        return results;
    } catch (error) {
        results.error = error.message;
        return results;
    }
}

/**
 * Run generic npm test
 */
async function runNpmTest(extractPath) {
    const results = createBaseTestResults('npm test');

    try {
        const { stdout, stderr } = await execPromise(
            'npm test 2>&1 || true',
            {
                cwd: extractPath,
                maxBuffer: 50 * 1024 * 1024,
                timeout: 300000,
                shell: true
            }
        );

        results.executed = true;

        // Try to parse common patterns
        const passMatch = stdout.match(/(\d+)\s+pass(?:ing|ed)?/i);
        const failMatch = stdout.match(/(\d+)\s+fail(?:ing|ed)?/i);
        const skipMatch = stdout.match(/(\d+)\s+(?:skip(?:ped)?|pending)/i);

        results.passed = passMatch ? parseInt(passMatch[1]) : 0;
        results.failed = failMatch ? parseInt(failMatch[1]) : 0;
        results.skipped = skipMatch ? parseInt(skipMatch[1]) : 0;
        results.total = results.passed + results.failed + results.skipped;

        // Check for error indicators
        if (stderr.includes('error') || stdout.includes('FAIL') || stdout.includes('Error:')) {
            if (results.failed === 0) results.failed = 1;
        }

        return results;
    } catch (error) {
        results.error = error.message;
        return results;
    }
}

/**
 * Run pytest tests
 */
async function runPytestTests(extractPath) {
    const results = createBaseTestResults('pytest');

    try {
        const { stdout } = await execPromise(
            'python -m pytest --tb=short -q 2>&1 || true',
            {
                cwd: extractPath,
                maxBuffer: 50 * 1024 * 1024,
                timeout: 300000,
                shell: true
            }
        );

        results.executed = true;

        // Parse pytest output
        const summaryMatch = stdout.match(/(\d+)\s+passed(?:,\s*(\d+)\s+failed)?(?:,\s*(\d+)\s+skipped)?/);
        if (summaryMatch) {
            results.passed = parseInt(summaryMatch[1]) || 0;
            results.failed = parseInt(summaryMatch[2]) || 0;
            results.skipped = parseInt(summaryMatch[3]) || 0;
            results.total = results.passed + results.failed + results.skipped;
        }

        // Extract failure messages
        const failureBlocks = stdout.match(/FAILED\s+(.+?)\s+-\s+(.+?)(?=\n|$)/g);
        if (failureBlocks) {
            for (const block of failureBlocks) {
                const match = block.match(/FAILED\s+(.+?)\s+-\s+(.+)/);
                if (match) {
                    results.failures.push({
                        test: match[1],
                        file: match[1].split('::')[0],
                        message: match[2]
                    });
                }
            }
        }

        return results;
    } catch (error) {
        results.error = error.message;
        return results;
    }
}

/**
 * Run Maven tests
 */
async function runMavenTests(extractPath) {
    const results = createBaseTestResults('Maven/JUnit');

    try {
        const { stdout } = await execPromise(
            'mvn test -q 2>&1 || true',
            {
                cwd: extractPath,
                maxBuffer: 50 * 1024 * 1024,
                timeout: 600000, // 10 minutes for Maven
                shell: true
            }
        );

        results.executed = true;

        // Parse Maven Surefire output
        const summaryMatch = stdout.match(/Tests run:\s*(\d+),\s*Failures:\s*(\d+),\s*Errors:\s*(\d+),\s*Skipped:\s*(\d+)/);
        if (summaryMatch) {
            results.total = parseInt(summaryMatch[1]) || 0;
            results.failed = (parseInt(summaryMatch[2]) || 0) + (parseInt(summaryMatch[3]) || 0);
            results.skipped = parseInt(summaryMatch[4]) || 0;
            results.passed = results.total - results.failed - results.skipped;
        }

        return results;
    } catch (error) {
        results.error = error.message;
        return results;
    }
}

/**
 * Create base test results object
 */
function createBaseTestResults(framework) {
    return {
        framework,
        executed: false,
        passed: 0,
        failed: 0,
        skipped: 0,
        total: 0,
        duration: 0,
        failures: [],
        coverage: null,
        error: null
    };
}

/**
 * Calculate coverage percentage from coverage map
 */
function calculateCoverage(coverageMap) {
    try {
        let totalStatements = 0;
        let coveredStatements = 0;

        for (const file of Object.values(coverageMap)) {
            if (file.s) {
                for (const [key, value] of Object.entries(file.s)) {
                    totalStatements++;
                    if (value > 0) coveredStatements++;
                }
            }
        }

        return totalStatements > 0 ? Math.round((coveredStatements / totalStatements) * 100) : null;
    } catch {
        return null;
    }
}

/**
 * Convert test results to issues for report
 */
function testResultsToIssues(testResults) {
    const issues = [];

    if (testResults.failures && testResults.failures.length > 0) {
        for (const failure of testResults.failures) {
            issues.push({
                file: failure.file || 'unknown',
                line: 0,
                severity: 'error',
                rule: 'test-failure',
                message: `[${testResults.framework}] ${failure.test}: ${failure.message?.substring(0, 200) || 'Test failed'}`
            });
        }
    }

    // Add warning if no tests found
    if (testResults.total === 0 && !testResults.error) {
        issues.push({
            file: 'project',
            line: 0,
            severity: 'warning',
            rule: 'no-tests',
            message: `No tests found for ${testResults.framework}`
        });
    }

    return issues;
}

module.exports = {
    installDependencies,
    runUnitTests,
    testResultsToIssues
};
