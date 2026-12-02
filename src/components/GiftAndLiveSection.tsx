import React from 'react';
import { Video } from 'lucide-react';
import { INVITATION_DATA, JAVANESE_ASSETS } from '../data/invitationData';
import { Reveal } from './Reveal';

interface GiftAndLiveSectionProps {
  onOpenGiftModal: () => void;
}

export const GiftAndLiveSection: React.FC<GiftAndLiveSectionProps> = ({
  onOpenGiftModal,
}) => {
  return (
    <div className="extra-wrapper relative w-full dj-paperize-surface px-6 py-16 -mt-12 mb-28">
      <div className="mx-auto max-w-[460px] space-y-8">
        {/* Send your gift card */}
        <div className="pay-stick bg-[#302218] p-8 text-center text-white">
          <h1 className="font-seasons text-[2.5rem] text-white mb-3 leading-tight">
            Send your gift
          </h1>
          <p className="text-[14px] font-light-body text-white/95 leading-relaxed mb-6">
            {INVITATION_DATA.giftNote}
          </p>
          <button
            type="button"
            onClick={onOpenGiftModal}
            className="inline-flex items-center justify-center bg-white text-[#302218] px-6 py-2.5 min-h-[44px] text-[14px] font-regular-body border-0 cursor-pointer hover:bg-white/90 transition-colors"
          >
            make a gift now
          </button>
        </div>

        {/* Live Streaming card */}
        <section id="live" className="bg-[#302218] p-8 text-center text-white">
          <Reveal direction="down">
            <h1 className="font-seasons text-[2.3rem] text-white mb-4 leading-tight">
              {INVITATION_DATA.liveStreaming.title}
            </h1>
          </Reveal>
          <Reveal direction="down">
            <p className="text-[14px] font-light-body text-white/95 leading-relaxed mb-6">
              {INVITATION_DATA.liveStreaming.description}
            </p>
          </Reveal>
          <Reveal direction="right">
            <a
              href={INVITATION_DATA.liveStreaming.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-white text-[#302218] px-6 py-2.5 min-h-[44px] text-[14px] font-regular-body hover:bg-white/90 transition-colors"
            >
              <Video className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{INVITATION_DATA.liveStreaming.buttonLabel}</span>
            </a>
          </Reveal>
        </section>
      </div>

      {/* Bottom Batik Corak */}
      <Reveal
        direction="fade"
        className="pointer-events-none absolute -bottom-[7rem] left-0 w-full"
      >
        <img
          src={JAVANESE_ASSETS.batikCorak}
          alt=""
          aria-hidden="true"
          className="w-full h-auto block"
        />
      </Reveal>
    </div>
  );
};
