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
