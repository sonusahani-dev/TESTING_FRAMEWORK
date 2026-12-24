import { motion } from 'framer-motion';
import { Shield } from 'lucide-react';

/**
 * Header Component
 * Displays the application title and logo
 */
export function Header() {
    return (
        <motion.header
            className="header"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
        >
            <div className="header-logo">
                <Shield size={56} strokeWidth={1.5} />
                <h1>Matchbest Group Testing Framework</h1>
            </div>
            <p>Comprehensive Security, Quality & Functional Testing</p>
        </motion.header>
    );
}
