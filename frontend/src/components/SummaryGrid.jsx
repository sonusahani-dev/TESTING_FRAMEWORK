import { motion } from 'framer-motion';

/**
 * SummaryGrid Component
 * Displays issue count summary cards
 */
export function SummaryGrid({ summary }) {
    const cards = [
        { key: 'total', label: 'Total Issues', value: summary.total },
        { key: 'critical', label: 'Critical', value: summary.critical },
        { key: 'high', label: 'High', value: summary.high },
        { key: 'medium', label: 'Medium', value: summary.medium },
        { key: 'low', label: 'Low', value: summary.low },
        { key: 'info', label: 'Info', value: summary.info }
    ];

    return (
        <div className="summary-grid">
            {cards.map((card, index) => (
                <motion.div
                    key={card.key}
                    className={`summary-card ${card.key}`}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.1 * (index + 1) }}
                >
                    <div className="summary-count">{card.value}</div>
                    <div className="summary-label">{card.label}</div>
                </motion.div>
            ))}
        </div>
    );
}
