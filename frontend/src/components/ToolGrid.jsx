import { motion } from 'framer-motion';
import { Code, Lock, TestTube, Gauge, CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react';

/**
 * ToolCard Component
 * Displays status for a single analysis tool
 */
export function ToolCard({ name, category, type, data }) {
    const icons = {
        quality: Code,
        security: Lock,
        testing: TestTube,
        load: Gauge
    };

    const Icon = icons[type] || Code;

    const getStatus = () => {
        if (data?.error) return 'error';
        if (data?.skipped) return 'skipped';
        return 'completed';
    };

    const status = getStatus();
    const issueCount = data?.issues?.length || 0;

    return (
        <motion.div
            className="tool-card"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ scale: 1.02 }}
        >
            <div className={`tool-icon ${type}`}>
                <Icon size={24} />
            </div>
            <div className="tool-info">
                <div className="tool-name">{name}</div>
                <div className="tool-category">{category} • {issueCount} issues</div>
            </div>
            <div className={`tool-status ${status}`}>
                {status === 'completed' && <CheckCircle2 size={14} />}
                {status === 'skipped' && <AlertTriangle size={14} />}
                {status === 'error' && <AlertCircle size={14} />}
                {' '}{status.charAt(0).toUpperCase() + status.slice(1)}
            </div>
        </motion.div>
    );
}

/**
 * ToolGrid Component
 * Displays all tool status cards
 */
export function ToolGrid({ results }) {
    const tools = [
        { name: 'ESLint', category: 'Code Quality', type: 'quality', data: results.codeQuality.eslint },
        { name: 'PMD', category: 'Code Quality', type: 'quality', data: results.codeQuality.pmd },
        { name: 'Semgrep', category: 'Security (SAST)', type: 'security', data: results.security.semgrep },
        { name: 'Dependency-Check', category: 'Security (SCA)', type: 'security', data: results.security.dependencyCheck },
        { name: 'Unit Tests', category: 'Unit Testing', type: 'testing', data: results.testing.unitTests },
        { name: 'Regression Tests', category: 'Regression Analysis', type: 'testing', data: results.testing.regressionTests },
        { name: 'Playwright', category: 'UI Testing', type: 'testing', data: results.testing.playwright },
        { name: 'Newman', category: 'API Testing', type: 'testing', data: results.testing.newman },
        { name: 'k6', category: 'Load Testing', type: 'load', data: results.testing.k6 }
    ];

    return (
        <>
            <h3 style={{ marginBottom: '20px', fontSize: '1.25rem' }}>Tool Execution Status</h3>
            <div className="tool-grid">
                {tools.map(tool => (
                    <ToolCard key={tool.name} {...tool} />
                ))}
            </div>
        </>
    );
}
