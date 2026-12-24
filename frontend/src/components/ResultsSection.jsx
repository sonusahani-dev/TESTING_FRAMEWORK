import { motion } from 'framer-motion';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { SummaryGrid } from './SummaryGrid';
import { ToolGrid } from './ToolGrid';

/**
 * ResultsSection Component
 * Displays analysis results with summary and tool status
 */
export function ResultsSection({ results, onDownload, onReset }) {
    return (
        <motion.section
            className="results-section"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
        >
            <div className="results-header">
                <h2>Analysis Complete</h2>
                <div style={{ display: 'flex', gap: '12px' }}>
                    <button className="download-btn" onClick={onDownload}>
                        <FileSpreadsheet size={18} /> Download Excel Report
                    </button>
                    <button className="upload-btn" onClick={onReset}>
                        <Upload size={18} /> New Analysis
                    </button>
                </div>
            </div>

            <SummaryGrid summary={results.summary} />
            <ToolGrid results={results} />
        </motion.section>
    );
}
