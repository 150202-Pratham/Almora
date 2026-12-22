import { motion, useReducedMotion } from 'framer-motion';

/**
 * Reveals children once as they scroll into view. Motion is skipped entirely
 * when the user prefers reduced motion.
 */
const Reveal = ({ children, delay = 0, y = 18, className, as = 'div' }) => {
  const reduceMotion = useReducedMotion();
  const MotionTag = motion[as] || motion.div;

  if (reduceMotion) {
    const Tag = as;
    return <Tag className={className}>{children}</Tag>;
  }

  return (
    <MotionTag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </MotionTag>
  );
};

export default Reveal;
