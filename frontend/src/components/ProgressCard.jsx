import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';

/**
 * ProgressCard Component
 * Displays analysis progress with animated bar
 */
export function ProgressCard({ progress, currentStep }) {
    return (
        <motion.section
            className="progress-section"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
        >
            <div className="progress-card">
                <div className="progress-header">
                    <h3>Analysis in Progress</h3>
                    <span className="progress-percentage">{progress}%</span>
                </div>
                <div className="progress-bar-container">
                    <motion.div
                        className="progress-bar"
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.5 }}
                    />
                </div>
                <div className="progress-step">
                    <Loader2 size={18} />
                    {currentStep}
                </div>
            </div>
        </motion.section>
    );
}
