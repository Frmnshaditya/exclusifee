import React from 'react';
import { Instagram } from 'lucide-react';
import { INVITATION_DATA, JAVANESE_ASSETS } from '../data/invitationData';
import { Reveal } from './Reveal';

export const CoupleProfileSection: React.FC = () => {
  const { bride, groom } = INVITATION_DATA;

  return (
    <section
      id="coupleProfile"
      className="relative w-full overflow-x-clip dj-paperize-surface pt-[6rem] pb-[4.5rem] mb-[5rem]"
    >
      <div className="mx-auto w-full max-w-[490px] px-4">
        {/* Bride Profile Card (.female) */}
        <Reveal direction="left" className="mb-12">
          <div className="relative rounded-[15px] bg-[#302218] p-4 pl-[26%] text-left text-white shadow-sm">
            {/* Protruding Wayang Female */}
            <div className="pointer-events-none absolute -top-[10%] right-[75%] h-[120%] w-auto">
              <img
                src={JAVANESE_ASSETS.wayangFemale}
                alt="Wayang Putri ornament"
                className="h-full w-auto max-w-none block"
              />
            </div>

            <div className="mb-1">
              <a
                href={bride.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[14px] font-bold text-white hover:opacity-80 transition-opacity"
              >
                <Instagram className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{bride.instagram}</span>
              </a>
            </div>

            <h4 className="mb-1 text-[1.45rem] leading-[1.2] text-white">
              <b className="font-seasons uppercase font-normal tracking-wide">
                {bride.fullName}
              </b>
            </h4>

            <p className="my-1 text-[14px] font-black-body text-white">
              {bride.childOrder}
            </p>
            <p className="my-1 text-[14px] font-light-body text-white/95 leading-snug">
              {bride.parents}
            </p>
            <p className="my-1 text-[14px] font-light-body text-white/90">
              {bride.origin}
            </p>
          </div>
        </Reveal>

        {/* Groom Profile Card (.male) */}
        <Reveal direction="right" className="mb-8">
          <div className="relative rounded-[15px] bg-[#302218] p-4 pr-[26%] text-right text-white shadow-sm">
            {/* Protruding Wayang Male */}
            <div className="pointer-events-none absolute -top-[10%] left-[75%] h-[120%] w-auto">
              <img
                src={JAVANESE_ASSETS.wayangMale}
                alt="Wayang Putra ornament"
                className="h-full w-auto max-w-none block"
              />
            </div>

            <div className="mb-1 flex justify-end">
              <a
                href={groom.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[14px] font-bold text-white hover:opacity-80 transition-opacity"
              >
                <Instagram className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{groom.instagram}</span>
              </a>
            </div>

            <h4 className="mb-1 text-[1.45rem] leading-[1.2] text-white">
              <b className="font-seasons uppercase font-normal tracking-wide">
                {groom.fullName}
              </b>
            </h4>

            <p className="my-1 text-[14px] font-black-body text-white">
              {groom.childOrder}
            </p>
            <p className="my-1 text-[14px] font-light-body text-white/95 leading-snug">
              {groom.parents}
            </p>
            <p className="my-1 text-[14px] font-light-body text-white/90">
              {groom.origin}
            </p>
          </div>
        </Reveal>
      </div>

      {/* Bottom Batik Corak Divider */}
      <Reveal
        direction="fade"
        className="pointer-events-none absolute top-[86%] left-0 w-full text-center z-[2]"
      >
        <img
          src={JAVANESE_ASSETS.batikCorak}
          alt=""
          aria-hidden="true"
          className="mx-auto w-[85%] h-auto block"
        />
      </Reveal>
    </section>
  );
};
