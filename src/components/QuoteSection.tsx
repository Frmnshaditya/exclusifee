import React from 'react';
import { INVITATION_DATA, JAVANESE_ASSETS } from '../data/invitationData';
import { Reveal } from './Reveal';

export const QuoteSection: React.FC = () => {
  return (
    <section
      id="quote"
      className="relative w-full overflow-x-clip bg-[#302218] pt-[64px] pb-[48px] px-4 sm:px-6"
    >
      {/* Right-side decorative layer (.decor-quote) */}
      <div className="decor-quote pointer-events-none relative w-full">
        {/* Batik corak rotated */}
        <Reveal
          direction="fade"
          className="absolute -right-[25%] top-[10rem] z-[2] w-[70%]"
        >
          <img
            src={JAVANESE_ASSETS.batikCorak}
            alt=""
            aria-hidden="true"
            className="w-full h-auto block -rotate-90"
          />
        </Reveal>

        {/* Red flower on right */}
        <Reveal
          direction="right"
          sway="anim_right"
          swayDurationSeconds={6}
          className="absolute -right-[10%] -top-[1rem] z-[2] w-[40%]"
        >
          <img
            src={JAVANESE_ASSETS.flowerRed1}
            alt=""
            aria-hidden="true"
            className="w-full h-auto block"
          />
        </Reveal>

        {/* Wayang Gunungan overlapping right */}
        <Reveal
          direction="up"
          sway="anim_center"
          swayDurationSeconds={7}
          className="absolute -right-[25%] -top-[15rem] z-[4] w-[50%]"
        >
          <img
            src={JAVANESE_ASSETS.wayangGunung}
            alt=""
            aria-hidden="true"
            className="w-full h-auto block"
          />
        </Reveal>
      </div>

      {/* Quote text */}
      <div className="relative z-[5] mx-auto w-full max-w-[480px] px-2">
        <Reveal direction="fade">
          <p className="quotes pr-[35%] text-left text-[13px] italic font-semibold leading-[1.7] text-white whitespace-pre-wrap my-3 font-light-body">
            {`${INVITATION_DATA.quote.arabic}\n\n${INVITATION_DATA.quote.meaning}\n${INVITATION_DATA.quote.source}`}
          </p>
        </Reveal>
      </div>
    </section>
  );
};
