import React, { useEffect, useState } from 'react';
import { INVITATION_DATA, JAVANESE_ASSETS } from '../data/invitationData';
import { CoverQrMiniTrigger } from './GuestQrPass';

interface CoverSectionProps {
  isOpened: boolean;
  isExiting: boolean;
  onOpenInvitation: () => void;
  variant: 'mobile-modal' | 'desktop-inline';
  guestName?: string;
  hasPersonalGuest?: boolean;
  invitationUrl?: string;
  onOpenQrModal?: () => void;
}

export const CoverSection: React.FC<CoverSectionProps> = ({
  isOpened,
  isExiting,
  onOpenInvitation,
  variant,
  guestName = 'Tamu Undangan',
  hasPersonalGuest = false,
  invitationUrl = '',
  onOpenQrModal,
}) => {
  const [photoIndex, setPhotoIndex] = useState(0);

  useEffect(() => {
    const photos = INVITATION_DATA.coverPhotos;
    if (photos.length <= 1) return;
    const timer = window.setInterval(() => {
      setPhotoIndex((prev) => (prev + 1) % photos.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  if (variant === 'mobile-modal' && isOpened && !isExiting) {
    return null;
  }

  const nameParts = INVITATION_DATA.coupleTitle.split('&');
  const firstName = (nameParts[0] || 'Design').trim();
  const secondName = (nameParts[1] || 'Presets').trim();

  const containerClass =
    variant === 'mobile-modal'
      ? `fixed inset-0 z-[999] h-[100dvh] w-full overflow-hidden dj-cover-bg lg:hidden ${
          isExiting ? 'dj-cover-exit pointer-events-none' : 'dj-cover-fade-in'
        }`
      : 'relative w-full h-screen overflow-hidden dj-cover-bg';

  return (
    <section
      id={variant === 'mobile-modal' ? 'welcome' : 'welcome-desktop'}
      aria-label="Wedding Invitation Cover"
      className={containerClass}
    >
      <div
        className="relative h-full w-[105%] -left-[2.5%] dj-paper-mask-5 overflow-hidden"
      >
        {/* Top gradient scrim */}
        <div className="overlay-cover-top" />

        {/* Couple background photo slideshow */}
        <div className="absolute inset-0 bg-[#302218]">
          {INVITATION_DATA.coverPhotos.map((src, idx) => (
            <img
              key={src}
              src={src}
              alt={`${INVITATION_DATA.coupleTitle} cover portrait ${idx + 1}`}
              referrerPolicy="no-referrer"
              className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-1000 ${
                idx === 0 ? 'opacity-100 z-[0]' : idx === photoIndex ? 'opacity-100 z-[1]' : 'opacity-0 z-[1]'
              }`}
            />
          ))}
        </div>

        {/* Overlay content */}
        <div className="relative z-10 flex h-full w-full flex-col items-center justify-start px-6">
          <div className="w-[85%] mx-auto pt-16 text-center text-white">
            <p
              id="wedding-of"
              className="dj-cover-wedding-of mb-0 text-[24px] font-light-body tracking-wide capitalize"
            >
              {INVITATION_DATA.coverLabel}
            </p>

            <div id="couple-name" className="dj-cover-couple my-[35px]">
              <h1
                id="couple-name-wrap"
                className="font-seasons text-[36px] sm:text-[42px] leading-[1.1] text-white font-normal"
              >
                <span>{firstName}</span>{' '}
                <span>&amp;</span>{' '}
                <span>{secondName}</span>
              </h1>
              <span
                id="date-text"
                className="dj-cover-date mt-2 block text-[15px] font-light-body tracking-[3px] text-white/95"
              >
                {INVITATION_DATA.shortDate}
              </span>
              {hasPersonalGuest && (
                <div className="dj-cover-date mt-3">
                  <p className="text-[11px] font-light-body tracking-wider text-white/80 uppercase m-0">
                    Kepada Yth.
                  </p>
                  <p className="font-seasons text-[20px] text-[#f5ebd8] leading-tight mt-0.5 m-0">
                    {guestName}
                  </p>
                </div>
              )}
            </div>
          </div>

          {hasPersonalGuest && invitationUrl && onOpenQrModal && (
            <div
              className={`absolute z-[99] ${
                variant === 'mobile-modal' ? 'bottom-[152px]' : 'bottom-[150px]'
              }`}
            >
              <CoverQrMiniTrigger
                guestName={guestName}
                invitationUrl={invitationUrl}
                onOpenModal={onOpenQrModal}
              />
            </div>
          )}

          {variant === 'mobile-modal' ? (
            <button
              id="button-open"
              type="button"
              onClick={onOpenInvitation}
              className="dj-anim-flash absolute bottom-[96px] z-[99] rounded-full border border-white/80 bg-[#302218]/75 px-[30px] py-[10px] min-h-[44px] text-[15px] font-bold tracking-wide text-white shadow-lg backdrop-blur-[3px] cursor-pointer transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-white"
            >
              open invitation
            </button>
          ) : (
            <div className="absolute bottom-20 z-20 flex flex-col items-center gap-2 text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] select-none">
              <div className="flex h-[38px] w-[24px] items-start justify-center rounded-full border-2 border-white/85 p-1.5">
                <span
                  className="block h-[6px] w-[3px] rounded-full bg-white"
                  style={{ animation: 'scrollWheelBounce 1.8s ease-in-out infinite' }}
                />
              </div>
              <span className="text-[13px] font-light-body tracking-wide">scroll down</span>
            </div>
          )}
        </div>

        {/* Bottom gradient scrim */}
        <div className="overlay-cover-bottom" />
      </div>

      {/* Hidden preload of batik border frame */}
      <img
        src={JAVANESE_ASSETS.bgCover}
        alt=""
        aria-hidden="true"
        className="sr-only"
      />
    </section>
  );
};
