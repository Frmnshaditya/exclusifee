import React, { useState } from 'react';
import { Instagram, Heart, QrCode } from 'lucide-react';
import { INVITATION_DATA, JAVANESE_ASSETS, WishEntry } from '../data/invitationData';
import { getAvatarColor, getInitials, validateWishInput } from '../utils/invitationLogic';
import { Reveal } from './Reveal';

interface WishesAndFooterSectionProps {
  wishes: WishEntry[];
  onAddWish: (wish: Omit<WishEntry, 'id' | 'createdAt'>) => void;
  onOpenCheckin?: () => void;
}

export const WishesAndFooterSection: React.FC<WishesAndFooterSectionProps> = ({
  wishes,
  onAddWish,
  onOpenCheckin,
}) => {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const nameParts = INVITATION_DATA.coupleTitle.split('&');
  const firstName = (nameParts[0] || 'Design').trim();
  const secondName = (nameParts[1] || 'Presets').trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateWishInput({ name, address, message });
    if (!check.valid) {
      setFormError(check.error || 'Please fill in all fields.');
      setSubmittedNotice(false);
      return;
    }
    setFormError(null);
    onAddWish({
      name: name.trim(),
      address: address.trim(),
      message: message.trim(),
    });
    setName('');
    setAddress('');
    setMessage('');
    setSubmittedNotice(true);
    window.setTimeout(() => setSubmittedNotice(false), 3500);
  };

  return (
    <div id="section-bottom" className="relative w-full bg-[#302218] overflow-hidden">
      {/* =========================================================
          WISHES LIST & SUBMISSION FORM
         ========================================================= */}
      <section id="wishes" className="relative w-full pt-8 pb-6 px-4">
        <div className="mx-auto w-full max-w-[470px]">
          <h1 className="font-seasons text-center text-[2.3rem] text-white mb-6">
            Wishes
          </h1>

          {/* Wish Bubbles List */}
          <div className="no-scrollbar max-h-[400px] overflow-y-auto px-1 space-y-3 mb-8">
            {wishes.map((wish) => (
              <div key={wish.id} className="flex items-start gap-3 text-left">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[15px] font-bold text-[#302218] select-none"
                  style={{ backgroundColor: getAvatarColor(wish.name) }}
                >
                  {getInitials(wish.name)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="dj-message-wish">
                    <div className="dj-arrow-left" aria-hidden="true" />
                    <p className="m-0 text-[12px] font-light-body text-[#302218] leading-snug">
                      <strong className="font-black-body">{wish.name}</strong>
                      <br />
                      at {wish.address}
                    </p>
                    <p className="mt-1.5 mb-0 text-[12px] font-light-body text-[#302218] leading-relaxed break-words">
                      &ldquo;{wish.message}&rdquo;
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Send a wish Form */}
          <div className="px-1">
            <p className="text-[15px] font-black-body text-white mb-3">
              Send a wish:
            </p>
            <form onSubmit={handleSubmit} noValidate className="space-y-3">
              <div>
                <label htmlFor="wish-name" className="sr-only">
                  Your full name
                </label>
                <input
                  id="wish-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  maxLength={200}
                  required
                  className="w-full rounded-md border border-white/15 bg-white/10 px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/50 focus:outline-none focus:border-white/60"
                />
              </div>

              <div>
                <label htmlFor="wish-address" className="sr-only">
                  Your address
                </label>
                <textarea
                  id="wish-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Your address"
                  rows={2}
                  maxLength={200}
                  required
                  className="w-full rounded-md border border-white/15 bg-white/10 px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/50 focus:outline-none focus:border-white/60"
                />
              </div>

              <div>
                <label htmlFor="wish-message" className="sr-only">
                  Your wedding wish
                </label>
                <textarea
                  id="wish-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="ex: congrats for this event"
                  rows={3}
                  maxLength={500}
                  required
                  className="w-full rounded-md border border-white/15 bg-white/10 px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/50 focus:outline-none focus:border-white/60"
                />
              </div>

              {formError && (
                <p role="alert" className="text-[13px] text-amber-200 font-light-body">
                  {formError}
                </p>
              )}

              {submittedNotice && (
                <p role="status" className="text-[13px] text-emerald-200 font-light-body">
                  Thank you! Your wedding wish has been added.
                </p>
              )}

              <button
                type="submit"
                className="w-full rounded-full bg-white text-[#302218] py-3 min-h-[44px] text-[15px] font-regular-body cursor-pointer hover:bg-white/90 transition-colors border-0"
              >
                submit now
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* =========================================================
          THANK YOU & 11-LAYER JAVANESE WAYANG FINALE (.thank-you)
         ========================================================= */}
      <div className="thank-you w-full text-center text-white mt-16">
        <h5 className="text-[1.25rem] font-light-body text-white mb-2">
          Thank You
        </h5>
        <div className="calling-name font-seasons text-[2.5rem] leading-none text-white">
          <span>{firstName}</span> <span>&amp;</span>
          <span className="block">{secondName}</span>
        </div>

        {/* 11-Layer Javanese Finale Scene (.decor-tx) */}
        <div className="decor-tx relative w-full h-[25rem] overflow-hidden -mt-[3.8rem] pointer-events-none">
          <Reveal
            direction="left"
            sway="anim_left"
            swayDurationSeconds={7}
            className="absolute -left-[25%] top-0 w-[50%]"
          >
            <img src={JAVANESE_ASSETS.branchFlower} alt="" aria-hidden="true" className="w-full h-auto block" />
          </Reveal>

          <Reveal
            direction="right"
            sway="anim_right"
            swayDurationSeconds={7}
            className="absolute -right-[25%] top-0 w-[50%]"
          >
            <img src={JAVANESE_ASSETS.branchFlower} alt="" aria-hidden="true" className="w-full h-auto block -scale-x-100" />
          </Reveal>

          <Reveal
            direction="up"
            sway="anim_center"
            swayDurationSeconds={8}
            className="absolute inset-x-0 -bottom-[33%] w-full text-center"
          >
            <img src={JAVANESE_ASSETS.wayangGunung} alt="" aria-hidden="true" className="mx-auto w-[70%] h-auto block" />
          </Reveal>

          <Reveal
            direction="right"
            sway="anim_right"
            swayDurationSeconds={6}
            className="absolute right-[17%] bottom-[30%] z-[2] w-[22%]"
          >
            <img src={JAVANESE_ASSETS.rose} alt="" aria-hidden="true" className="w-full h-auto block" />
          </Reveal>

          <Reveal
            direction="left"
            sway="anim_left"
            swayDurationSeconds={6}
            className="absolute left-[17%] bottom-[30%] z-[2] w-[22%]"
          >
            <img src={JAVANESE_ASSETS.rose} alt="" aria-hidden="true" className="w-full h-auto block -scale-x-100" />
          </Reveal>

          <Reveal
            direction="up"
            sway="anim_center"
            swayDurationSeconds={7}
            className="absolute -left-[10%] -bottom-[15%] z-[3] w-[40%]"
          >
            <img src={JAVANESE_ASSETS.wayangFemale} alt="" aria-hidden="true" className="w-full h-auto block" />
          </Reveal>

          <Reveal
            direction="up"
            sway="anim_center"
            swayDurationSeconds={7}
            className="absolute -right-[10%] -bottom-[13%] z-[3] w-[40%]"
          >
            <img src={JAVANESE_ASSETS.wayangMale} alt="" aria-hidden="true" className="w-full h-auto block" />
          </Reveal>

          <Reveal
            direction="up"
            sway="anim_center"
            swayDurationSeconds={8}
            className="absolute left-0 -bottom-[15%] z-[3] w-[40%]"
          >
            <img src={JAVANESE_ASSETS.leavesLarge} alt="" aria-hidden="true" className="w-full h-auto block" />
          </Reveal>

          <Reveal
            direction="up"
            sway="anim_center"
            swayDurationSeconds={8}
            className="absolute right-0 -bottom-[15%] z-[3] w-[40%]"
          >
            <img src={JAVANESE_ASSETS.leavesLarge} alt="" aria-hidden="true" className="w-full h-auto block -scale-x-100" />
          </Reveal>

          <Reveal
            direction="left"
            sway="anim_left"
            swayDurationSeconds={5}
            className="absolute -left-[10%] -bottom-[15%] z-[4] w-[25%]"
          >
            <img src={JAVANESE_ASSETS.blueFlower} alt="" aria-hidden="true" className="w-full h-auto block" />
          </Reveal>

          <Reveal
            direction="right"
            sway="anim_right"
            swayDurationSeconds={5}
            className="absolute -right-[10%] -bottom-[15%] z-[4] w-[25%]"
          >
            <img src={JAVANESE_ASSETS.blueFlower} alt="" aria-hidden="true" className="w-full h-auto block -scale-x-100" />
          </Reveal>
        </div>
      </div>

      {/* =========================================================
          FOOTER
         ========================================================= */}
      <footer id="footer" className="w-full bg-[#302218] pt-8 pb-[105px] text-center text-white">
        <div className="mx-auto max-w-[460px] px-4">
          <p className="text-[12px] font-light-body text-white/80 mb-1">
            Dreamy Javanese Edition
          </p>
          <p className="text-[12px] font-regular-body tracking-wider text-white mb-3">
            {INVITATION_DATA.coupleTitle} <span className="text-[#f63854]">·</span> {INVITATION_DATA.shortDate}
          </p>
          <div className="flex items-center justify-center gap-4 text-white/80">
            <a
              href={INVITATION_DATA.bride.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Bride Instagram"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 hover:bg-white hover:text-[#302218] transition-colors"
            >
              <Heart className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href={INVITATION_DATA.groom.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Couple Instagram"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 hover:bg-white hover:text-[#302218] transition-colors"
            >
              <Instagram className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
          {onOpenCheckin && (
            <div className="mt-5">
              <button
                type="button"
                onClick={onOpenCheckin}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-[11px] font-light-body text-white/75 hover:bg-white hover:text-[#302218] transition-colors cursor-pointer"
              >
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Petugas Check-In</span>
              </button>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};
