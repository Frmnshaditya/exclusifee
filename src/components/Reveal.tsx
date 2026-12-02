import React from 'react';
import { useScrollReveal } from '../hooks/useScrollReveal';

export type RevealDirection = 'up' | 'down' | 'left' | 'right' | 'fade';
export type SwayKind = 'anim_left' | 'anim_center' | 'anim_right';

interface RevealProps {
  children: React.ReactNode;
  direction?: RevealDirection;
  delaySeconds?: number;
  durationSeconds?: number;
  sway?: SwayKind;
  swayDurationSeconds?: number;
  className?: string;
  style?: React.CSSProperties;
  replayOnScroll?: boolean;
}

export const Reveal: React.FC<RevealProps> = ({
  children,
  direction = 'up',
  delaySeconds = 0,
  durationSeconds = 1,
  sway,
  swayDurationSeconds,
  className = '',
  style,
  replayOnScroll = true,
}) => {
  const { ref, isVisible } = useScrollReveal<HTMLDivElement>({
    threshold: 0.08,
    rootMargin: '0px 0px -3% 0px',
    replayOnScroll,
  });

  const combinedStyle: React.CSSProperties = {
    ...style,
    ['--reveal-delay' as string]: `${delaySeconds}s`,
    ['--reveal-dur' as string]: `${durationSeconds}s`,
    ...(swayDurationSeconds ? { ['--sway-dur' as string]: `${swayDurationSeconds}s` } : {}),
  };

  return (
    <div
      ref={ref}
      data-dir={direction}
      className={`dj-reveal ${isVisible ? 'dj-reveal-visible' : 'dj-reveal-hidden'} ${className}`}
      style={combinedStyle}
    >
      {sway ? (
        <div className={sway} style={swayDurationSeconds ? { ['--sway-dur' as string]: `${swayDurationSeconds}s` } : undefined}>
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  );
};
