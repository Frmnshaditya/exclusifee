import React, { useEffect, useState } from 'react';
import { INVITATION_DATA } from '../data/invitationData';
import { BottomNavBar, NavSectionId } from './BottomNavBar';

interface DesktopShowcaseProps {
  activeSection: NavSectionId;
  onNavigateSection: (id: NavSectionId) => void;
}

const PARTICLES = [
  { left: '14%', top: '65%', size: 5, dur: 9, delay: 0.4 },
  { left: '26%', top: '78%', size: 6, dur: 11, delay: 2.1 },
  { left: '38%', top: '52%', size: 4, dur: 8.5, delay: 1.3 },
  { left: '49%', top: '72%', size: 6, dur: 12, delay: 3.4 },
  { left: '62%', top: '60%', size: 5, dur: 9.5, delay: 0.8 },
  { left: '74%', top: '82%', size: 4, dur: 10.5, delay: 2.7 },
  { left: '83%', top: '48%', size: 5, dur: 11.5, delay: 1.9 },
  { left: '20%', top: '38%', size: 4, dur: 9, delay: 4.1 },
  { left: '56%', top: '32%', size: 5, dur: 10, delay: 3.0 },
  { left: '71%', top: '28%', size: 4, dur: 8.8, delay: 1.1 },
];

export const DesktopShowcase: React.FC<DesktopShowcaseProps> = ({
  activeSection,
  onNavigateSection,
}) => {
  const [photoIndex, setPhotoIndex] = useState(0);

  useEffect(() => {
    const photos = INVITATION_DATA.separatorPhotos;
    if (photos.length <= 1) return;
    const timer = window.setInterval(() => {
      setPhotoIndex((prev) => (prev + 1) % photos.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  const nameParts = INVITATION_DATA.coupleTitle.split('&');
  const firstName = (nameParts[0] || 'Design').trim();
  const secondName = (nameParts[1] || 'Presets').trim();

  return (
    <aside className="dj-desktop-showcase" aria-label="Couple Showcase">
      {/* Stacked torn-paper visual bands matching Dreamy Javanese desktop showcase */}
      <div className="relative h-full w-full overflow-hidden bg-[#302218]">
        {INVITATION_DATA.separatorPhotos.map((src, idx) => (
          <img
            key={src}
            src={src}
            alt={`${INVITATION_DATA.coupleTitle} desktop showcase ${idx + 1}`}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-1000 ${
              idx === 0 ? 'opacity-100 z-[0]' : idx === photoIndex ? 'opacity-100 z-[1]' : 'opacity-0 z-[1]'
            }`}
          />
        ))}

        {/* Torn paper horizontal band overlay in the middle like reference */}
        <div className="pointer-events-none absolute inset-x-0 top-[24%] h-[52%] overflow-hidden dj-paper-mask-3 opacity-95">
          <img
            src={INVITATION_DATA.coverPhotos[0]}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover object-[50%_22%]"
          />
        </div>

        {/* Soft bottom vignette */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(48,34,24,0.12) 0%, rgba(48,34,24,0.05) 48%, rgba(48,34,24,0.62) 100%)',
          }}
        />

        {/* Floating glowing particles */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="absolute rounded-full bg-white/80 blur-[0.5px]"
              style={{
                left: p.left,
                top: p.top,
                width: `${p.size}px`,
                height: `${p.size}px`,
                boxShadow: '0 0 8px rgba(255,255,255,0.75)',
                animation: `floatParticle ${p.dur}s ease-in-out ${p.delay}s infinite`,
              }}
            />
          ))}
        </div>

        {/* Bottom-left Couple Title */}
        <div className="pointer-events-none absolute bottom-10 left-14 z-10 text-white">
          <p className="font-seasons text-[28px] leading-[1.15] tracking-normal drop-shadow-sm">
            {firstName} &amp;
            <span className="block">{secondName}</span>
          </p>
        </div>

        {/* Vertical Floating Nav Bar on right edge of left showcase */}
        <BottomNavBar
          activeSection={activeSection}
          onNavigate={onNavigateSection}
          orientation="desktop"
        />
      </div>
    </aside>
  );
};
