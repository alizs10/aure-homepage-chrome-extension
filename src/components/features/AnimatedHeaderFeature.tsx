import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface AnimatedHeaderFeatureProps {
    show: boolean;
    children: ReactNode;
}

export default function AnimatedHeaderFeature({
    show,
    children,
}: AnimatedHeaderFeatureProps) {
    return (
        <AnimatePresence initial={false}>
            {show && (
                <motion.div
                    initial={{ width: 0, opacity: 0, scale: 0.95 }}
                    animate={{ width: 'auto', opacity: 1, scale: 1 }}
                    exit={{ width: 0, opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="overflow-hidden flex items-center"
                >
                    <div className="pr-1 sm:pr-2 flex items-center">
                        {children}
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
