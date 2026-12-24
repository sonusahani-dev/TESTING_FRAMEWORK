import { motion } from 'framer-motion';
import { AlertCircle, Upload } from 'lucide-react';

/**
 * ErrorCard Component
 * Displays error state with retry option
 */
export function ErrorCard({ error, onRetry }) {
    return (
        <motion.div
            className="progress-section"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
        >
            <div className="progress-card" style={{ textAlign: 'center' }}>
                <AlertCircle size={48} color="#eb3349" style={{ marginBottom: '16px' }} />
                <h3>Analysis Failed</h3>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
                    {error || 'An error occurred during the analysis. Please try again.'}
                </p>
                <button className="upload-btn" onClick={onRetry}>
                    <Upload size={18} /> Try Again
                </button>
            </div>
        </motion.div>
    );
}
