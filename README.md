# Aegis Testing Framework

A comprehensive testing framework that processes codebases via ZIP upload and generates unified security, quality, and functional testing reports in CSV/Excel format.

## 🛠️ Tools Integrated

| Category | Tools |
|----------|-------|
| **Code Quality** | ESLint, PMD, SonarQube |
| **Security (SAST)** | Semgrep |
| **Security (SCA)** | OWASP Dependency-Check |
| **Security (DAST)** | OWASP ZAP |
| **UI Testing** | Playwright |
| **API Testing** | Newman (Postman) |
| **Load Testing** | k6 |
| **Reporting** | Allure, ExcelJS |

## 🚀 Quick Start

### Prerequisites

Install these tools globally (or ensure they're in PATH):

```bash
npm install -g eslint semgrep newman
# PMD, Dependency-Check, k6, Playwright - install per their docs
```

### Running the Framework

1. **Start the Backend:**
```bash
cd backend
npm install
node index.js
```

2. **Start the Frontend:**
```bash
cd frontend
npm install
npm run dev
```

3. **Access the Dashboard:**
   Open [http://localhost:5173](http://localhost:5173)

4. **Upload a ZIP file** containing your codebase and wait for analysis.

5. **Download the Excel/CSV report** when complete.

## 📁 Project Structure

```
TESTING_FRAMEWORK/
├── backend/
│   ├── index.js              # Express API server
│   └── services/
│       ├── runner.service.js # Tool execution logic
│       └── report.service.js # Excel/CSV generation
├── frontend/
│   └── src/
│       ├── App.jsx           # React dashboard
│       └── index.css         # Premium styling
└── templates/
    ├── Jenkinsfile           # Jenkins CI pipeline
    ├── .gitlab-ci.yml        # GitLab CI pipeline
    └── aegis.config.json     # Configuration template
```

## 📊 Report Format

The generated Excel report contains:

| Sheet | Contents |
|-------|----------|
| **Summary** | Issue counts by severity |
| **Code Quality** | ESLint + PMD issues |
| **Security** | Semgrep + Dependency-Check findings |
| **Testing** | Playwright + Newman failures |
| **Tool Status** | Execution status per tool |

## ⚙️ Configuration

Copy `templates/aegis.config.json` to your project root and customize:

```json
{
  "codeQuality": {
    "eslint": { "enabled": true },
    "pmd": { "enabled": false }
  },
  "security": {
    "semgrep": { "enabled": true },
    "dependencyCheck": { "enabled": true }
  }
}
```

## 🔄 CI/CD Integration

### Jenkins
Copy `templates/Jenkinsfile` to your repository.

### GitLab CI
Copy `templates/.gitlab-ci.yml` to your repository.

## 📄 License

MIT
