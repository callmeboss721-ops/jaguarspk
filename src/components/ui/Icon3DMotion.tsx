'use client';
import React from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { JAGUAR_MINI_ICONS, resolveJaguarMiniIconKey, type JaguarMotionIconKey } from '@/lib/jaguar-mini-icons';

export type Pos3DIconKey = JaguarMotionIconKey;

/**
 * Resolves the exact 3D Motion icon key for JAGUAR SPK (/staff & ปิดกะ/เงิน),
 * including staff quota / cost-price bills with custom Thai notes.
 */
export function resolvePos3DIconKey(nameOrNote: string, unit?: string): Pos3DIconKey {
  return resolveJaguarMiniIconKey(nameOrNote, unit);
}

interface Icon3DMotionProps {
  name: Pos3DIconKey;
  size?: number;
  /**
   * 'apng'   = uses native Animated 3D Motion .png (/icons/motion_apng_256/*.png) with zero JS loop overhead
   * 'framer' = uses 512px Static 3D PNG (/icons/static_3d_512/*.png) animated at 60fps via Framer Motion
   */
  mode?: 'apng' | 'framer';
  interactiveTilt?: boolean;
  className?: string;
  alt?: string;
}

export const Icon3DMotion: React.FC<Icon3DMotionProps> = ({
  name,
  size = 48,
  mode = 'apng',
  interactiveTilt = true,
  className = '',
  alt,
}) => {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [16, -16]), { stiffness: 260, damping: 20 });
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-16, 16]), { stiffness: 260, damping: 20 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactiveTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const src =
    mode === 'apng'
      ? JAGUAR_MINI_ICONS[name]
      : `/icons/static_3d_512/${name}.png`;

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        width: size,
        height: size,
        perspective: 600,
        rotateX: interactiveTilt ? rotateX : 0,
        rotateY: interactiveTilt ? rotateY : 0,
        transformStyle: 'preserve-3d',
      }}
      animate={
        mode === 'framer'
          ? {
              y: [0, -4, 0],
              rotateZ: [-1.5, 1.5, -1.5],
            }
          : undefined
      }
      transition={
        mode === 'framer'
          ? {
              duration: 2.8,
              repeat: Infinity,
              ease: 'easeInOut',
            }
          : undefined
      }
      whileHover={{ scale: 1.12 }}
      whileTap={{ scale: 0.92 }}
      className={`inline-flex items-center justify-center select-none shrink-0 ${className}`}
    >
      <img
        src={src}
        alt={alt || name}
        width={size}
        height={size}
        draggable={false}
        className="w-full h-full object-contain pointer-events-none drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
      />
    </motion.div>
  );
};
