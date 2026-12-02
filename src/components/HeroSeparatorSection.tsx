import React, { useEffect, useState } from 'react';
import { INVITATION_DATA, JAVANESE_ASSETS } from '../data/invitationData';
import { Reveal } from './Reveal';

export const HeroSeparatorSection: React.FC = () => {
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    const photos = INVITATION_DATA.separatorPhotos;
    if (photos.length <= 1) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % photos.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, []);

  const nameParts = INVITATION_DATA.coupleTitle.split('&');
  const firstName = (nameParts[0] || 'Design').trim();
  const secondName = (nameParts[1] || 'Presets').trim();

  return (
    <section
      id="separator"
      className="relative w-full overflow-x-clip bg-[#302218]"
    >
      <div
        id="widget"
        className="relative w-full bg-[#302218] pt-[13rem] pb-6 -mb-[2px]"
      >
        {/* Top Ornamental Composition (.decor-widget) */}
        <div className="decor-widget pointer-events-none absolute top-0 left-0 z-[4] w-full">
          {/* Batik landscape top-right */}
          <Reveal
            direction="fade"
            className="absolute -right-[40%] -top-[2rem] z-[2] w-[80%]"
          >
            <img
              src={JAVANESE_ASSETS.batikLandscape}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block"
            />
          </Reveal>

          {/* Batik corak top-left */}
          <Reveal
            direction="fade"
            className="absolute left-0 -top-[2rem] z-[1] w-[70%]"
          >
            <img
              src={JAVANESE_ASSETS.batikCorak}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block"
            />
          </Reveal>

          {/* Leaves large top-left */}
          <Reveal
            direction="left"
            sway="anim_left"
            swayDurationSeconds={7}
            className="absolute -left-[15%] -top-[3rem] z-[2] w-[65%]"
          >
            <img
              src={JAVANESE_ASSETS.leavesLarge}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block rotate-[51deg]"
            />
          </Reveal>

          {/* Leaves small top-left */}
          <Reveal
            direction="left"
            sway="anim_left"
            swayDurationSeconds={6}
            className="absolute -left-[25%] -top-[2rem] z-[3] w-[45%]"
          >
            <img
              src={JAVANESE_ASSETS.leavesSmall}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block"
            />
          </Reveal>

          {/* Bangao (Javanese crane) top-left */}
          <Reveal
            direction="left"
            sway="anim_left"
            swayDurationSeconds={8}
            className="absolute -left-[20%] top-[2rem] z-[5] w-[55%]"
          >
            <img
              src={JAVANESE_ASSETS.bangao}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block -scale-x-100"
            />
          </Reveal>

          {/* Couple calling name on right */}
          <div className="calling-name absolute top-[7.5rem] right-[1.5rem] z-[6] text-right font-seasons font-bold text-[2rem] leading-none text-white">
            <span className="calling-female">{firstName}</span>{' '}
            <span className="and">&amp;</span>
            <span className="calling-male block">{secondName}</span>
          </div>
        </div>

        {/* Torn-paper masked couple separator photo */}
        <Reveal direction="fade" className="relative z-[3] w-full">
          <div className="relative h-[54vh] w-[105%] -left-[2.5%] dj-paper-mask-3 overflow-hidden bg-[#302218]">
            {INVITATION_DATA.separatorPhotos.map((src, idx) => (
              <img
                key={src}
                src={src}
                alt={`${INVITATION_DATA.coupleTitle} portrait ${idx + 1}`}
                referrerPolicy="no-referrer"
                className={`absolute inset-0 h-full w-full object-cover object-[50%_15%] transition-opacity duration-1000 ${
                  idx === 0 ? 'opacity-100 z-[0]' : idx === slideIndex ? 'opacity-100 z-[1]' : 'opacity-0 z-[1]'
                }`}
              />
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
};
