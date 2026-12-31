import { ReactNode, useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';

interface ArchivePlateFrameProps {
  children: ReactNode;
  aspectClassName: string;
  className?: string;
  delay?: number;
  parallaxOffset?: number;
  priority?: boolean;
}

/**
 * Reusable editorial reveal and scroll-parallax frame for Lookbook and Campaign archive plates.
 * Uses GPU-composited transform and clip-path animations only.
 */
export function ArchivePlateFrame({
  children,
  aspectClassName,
  className = '',
  delay = 0,
  parallaxOffset = 24,
  priority = false,
}: ArchivePlateFrameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });

  const mediaY = useTransform(scrollYProgress, [0, 1], [-parallaxOffset, parallaxOffset]);

  return (
    <motion.div
      ref={containerRef}
      initial={
        priority
          ? { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }
          : { opacity: 0, y: 20, clipPath: 'inset(8% 0% 0% 0%)' }
      }
      whileInView={{ opacity: 1, y: 0, clipPath: 'inset(0% 0% 0% 0%)' }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.78, delay, ease: [0.16, 1, 0.3, 1] }}
      className={`relative overflow-hidden ${aspectClassName} ${className}`}
    >
      <motion.div
        style={{ y: mediaY }}
        className="h-[112%] w-full -translate-y-[6%] will-change-transform"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
