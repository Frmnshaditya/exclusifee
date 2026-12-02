import React, { useEffect, useState } from 'react';
import { Clock, MapPin, ClipboardCheck } from 'lucide-react';
import { INVITATION_DATA, JAVANESE_ASSETS } from '../data/invitationData';
import { computeCountdown, padTwoDigits } from '../utils/invitationLogic';
import { Reveal } from './Reveal';

interface CountdownRundownSectionProps {
  rsvpCount: number;
  onOpenRsvpModal: () => void;
}

export const CountdownRundownSection: React.FC<CountdownRundownSectionProps> = ({
  rsvpCount,
  onOpenRsvpModal,
}) => {
  const [countdown, setCountdown] = useState(() =>
    computeCountdown(INVITATION_DATA.targetDateIso)
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(computeCountdown(INVITATION_DATA.targetDateIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section
      id="weddingDetail"
      className="relative w-full bg-[#302218] overflow-x-clip pb-4"
    >
      {/* =========================================================
          SAVE THE DATE & COUNTDOWN WITH JOGLO HOUSE ORNAMENTS
         ========================================================= */}
      <div id="countdown" className="relative w-full pt-[15rem] mt-24">
        {/* Decorative Joglo House, Trees & Crane (.decor-countdown) */}
        <div className="decor-countdown pointer-events-none absolute top-0 left-0 w-full">
          {/* Crane top center-right */}
          <Reveal
            direction="up"
            sway="anim_center"
            swayDurationSeconds={7}
            className="absolute -right-[8%] -top-[8rem] z-[4] w-full text-center"
          >
            <img
              src={JAVANESE_ASSETS.bangao}
              alt=""
              aria-hidden="true"
              className="mx-auto w-[50%] h-auto block"
            />
          </Reveal>

          {/* Orange tree right */}
          <Reveal
            direction="right"
            sway="anim_right"
            swayDurationSeconds={6}
            className="absolute -right-[25%] -top-[4rem] z-[2] w-[65%]"
          >
            <img
              src={JAVANESE_ASSETS.orangeBigTree}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block -rotate-[20deg]"
            />
          </Reveal>

          {/* Red tree left */}
          <Reveal
            direction="up"
            sway="anim_center"
            swayDurationSeconds={8}
            className="absolute -left-[29%] -top-[4rem] z-[2] w-[80%]"
          >
            <img
              src={JAVANESE_ASSETS.redBigTree}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block"
            />
          </Reveal>

          {/* Joglo traditional Javanese house center */}
          <Reveal
            direction="up"
            className="relative z-[3] w-full text-center"
          >
            <img
              src={JAVANESE_ASSETS.houseJava}
              alt="Traditional Javanese Joglo house illustration"
              className="mx-auto w-[85%] h-auto block"
            />
          </Reveal>
        </div>

        {/* Parchment Countdown Card (.countdown-section) */}
        <div className="countdown-section relative z-[5] mx-auto w-full max-w-[490px] dj-countdown-card px-8 pt-12 pb-10 text-center text-[#302218]">
          <Reveal direction="down">
            <h1 className="font-seasons text-[2.3rem] text-[#302218] mb-0 leading-tight">
              Save the Date
            </h1>
          </Reveal>

          <Reveal direction="up">
            <ul className="mt-3 mb-4 flex items-center justify-center gap-3 sm:gap-5 p-0 list-none tabular-nums">
              <li className="px-2 py-1 text-center uppercase text-[13px] font-black-body text-[#302218]">
                <span className="block leading-none mb-1">
                  <b className="font-seasons text-[1.85rem] font-normal text-[#302218]">
                    {padTwoDigits(countdown.days)}
                  </b>
                </span>
                days
              </li>
              <li className="px-2 py-1 text-center uppercase text-[13px] font-black-body text-[#302218]">
                <span className="block leading-none mb-1">
                  <b className="font-seasons text-[1.85rem] font-normal text-[#302218]">
                    {padTwoDigits(countdown.hours)}
                  </b>
                </span>
                hours
              </li>
              <li className="px-2 py-1 text-center uppercase text-[13px] font-black-body text-[#302218]">
                <span className="block leading-none mb-1">
                  <b className="font-seasons text-[1.85rem] font-normal text-[#302218]">
                    {padTwoDigits(countdown.minutes)}
                  </b>
                </span>
                minutes
              </li>
              <li className="px-2 py-1 text-center uppercase text-[13px] font-black-body text-[#302218]">
                <span className="block leading-none mb-1">
                  <b className="font-seasons text-[1.85rem] font-normal text-[#302218]">
                    {padTwoDigits(countdown.seconds)}
                  </b>
                </span>
                seconds
              </li>
            </ul>
          </Reveal>

          <Reveal direction="up">
            <p className="tgl-acara text-[16px] font-light-body text-[#302218] mb-3">
              {INVITATION_DATA.fullDateLabel}
            </p>
          </Reveal>

          <div className="mx-auto max-w-[330px] px-2">
            <p className="text-[14px] font-light-body leading-[1.55] text-[#302218] mb-4">
              {INVITATION_DATA.venueSummary}
            </p>
            <a
              href={INVITATION_DATA.venueMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-full border border-[#302218] px-6 py-2 min-h-[40px] text-[14px] font-light-body text-[#302218] hover:bg-[#302218] hover:text-white transition-colors"
            >
              see location
            </a>
          </div>
        </div>
      </div>

      {/* =========================================================
          EVENT RUNDOWN: MARRIAGE CONTRACT & RECEPTION
         ========================================================= */}
      <div id="list-rundown" className="relative z-[3] w-full py-10 px-4 text-center">
        <div className="mx-auto max-w-[460px] space-y-12">
          {INVITATION_DATA.events.map((ev) => (
            <Reveal key={ev.id} direction="up">
              <div className="item-rundown text-white">
                <h1 className="font-seasons text-[2.3rem] capitalize text-white mb-3">
                  {ev.title}
                </h1>
                <p className="text-[15px] font-light-body text-white mb-1.5">
                  {ev.date}
                </p>
                <p className="flex items-center justify-center gap-1.5 text-[15px] font-light-body text-white mb-2">
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{ev.time}</span>
                </p>
                <p className="flex items-start justify-center gap-1.5 text-[14px] font-light-body text-white/95 whitespace-pre-wrap leading-relaxed max-w-[360px] mx-auto mb-5">
                  <MapPin className="h-4 w-4 shrink-0 mt-1" aria-hidden="true" />
                  <span>{ev.address}</span>
                </p>
                <a
                  href={ev.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-full border border-white px-6 py-2 min-h-[40px] text-[14px] font-light-body text-white hover:bg-white hover:text-[#302218] transition-colors"
                >
                  see location
                </a>
              </div>
            </Reveal>
          ))}
        </div>
      </div>

      {/* =========================================================
          RSVP SECTION WITH WAYANG GUNUNGAN & FLORAL DECOR
         ========================================================= */}
      <div id="maps" className="rsvp-wrapper relative w-full pt-[20rem] overflow-x-clip">
        {/* Background batik paper strip behind decor */}
        <img
          src={JAVANESE_ASSETS.paperizeFull}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute top-[15rem] left-0 w-full h-auto opacity-95"
        />

        {/* Layered RSVP Ornaments (.decor-rsvp) */}
        <div className="decor-rsvp pointer-events-none absolute top-0 left-0 z-[3] w-full">
          <Reveal direction="fade" className="w-full">
            <img
              src={JAVANESE_ASSETS.batikCorak}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block"
            />
          </Reveal>

          <Reveal
            direction="left"
            sway="anim_left"
            swayDurationSeconds={7}
            className="absolute -left-[27%] top-0 w-[60%]"
          >
            <img
              src={JAVANESE_ASSETS.leavesLarge}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block"
            />
          </Reveal>

          <Reveal
            direction="right"
            sway="anim_right"
            swayDurationSeconds={7}
            className="absolute -right-[27%] top-0 w-[60%]"
          >
            <img
              src={JAVANESE_ASSETS.leavesLarge}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block -scale-x-100"
            />
          </Reveal>

          <Reveal
            direction="up"
            sway="anim_center"
            swayDurationSeconds={6}
            className="absolute -left-[12%] top-[7rem] w-[60%]"
          >
            <img
              src={JAVANESE_ASSETS.flowerRed1}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block"
            />
          </Reveal>

          <Reveal
            direction="up"
            sway="anim_center"
            swayDurationSeconds={6}
            className="absolute -right-[12%] top-[7rem] w-[60%]"
          >
            <img
              src={JAVANESE_ASSETS.flowerRed1}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block -scale-x-100"
            />
          </Reveal>

          <Reveal
            direction="up"
            sway="anim_center"
            swayDurationSeconds={8}
            className="relative w-full text-center"
          >
            <img
              src={JAVANESE_ASSETS.wayangGunung}
              alt=""
              aria-hidden="true"
              className="mx-auto w-[55%] h-auto block"
            />
          </Reveal>
        </div>

        {/* RSVP Masked Card (#rsvp) */}
        <div
          id="rsvp"
          className="relative z-[2] mx-auto w-[92%] max-w-[480px] dj-paper-mask-5 pt-[18rem] px-8 pb-8 overflow-hidden"
          style={{
            backgroundImage: `url(${INVITATION_DATA.rsvpBackgroundPhoto})`,
            backgroundSize: 'cover',
            backgroundPosition: '50% 25%',
          }}
        >
          <div className="relative z-[3] bg-[#302218] px-6 pt-8 pb-16 -mb-8 text-center text-white">
            <h2 className="font-seasons text-[4rem] font-bold leading-none text-white mb-5">
              RSVP
            </h2>
            <p className="text-[15px] font-light-body text-white/95 mb-6 leading-relaxed">
              <strong className="font-black-body">{rsvpCount} guest</strong> response will join, let&apos;s send your response too.
            </p>
            <button
              type="button"
              onClick={onOpenRsvpModal}
              className="inline-flex items-center justify-center gap-2 bg-white text-[#302218] px-6 py-3 min-h-[44px] text-[14px] font-bold uppercase tracking-wide border-0 cursor-pointer hover:bg-white/90 transition-colors"
            >
              <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Reservation (RSVP)</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================
          CLOSING MESSAGE & ALSO INVITE
         ========================================================= */}
      <div id="bottom-rundown" className="relative z-[3] mx-auto max-w-[460px] px-6 pt-12 text-center text-white">
        <Reveal direction="right">
          <p className="text-[15px] font-light-body leading-relaxed text-white mb-6">
            {INVITATION_DATA.closingMessage}
          </p>
        </Reveal>

        <Reveal direction="down">
          <p className="uppercase text-[14px] font-black-body tracking-wide text-white mb-2">
            also invite:
          </p>
        </Reveal>

        <Reveal direction="up">
          <ul id="also_inviting" className="list-none p-0 m-0 space-y-0.5 text-[14px] font-light-body text-white/95">
            {INVITATION_DATA.alsoInvite.map((group) => (
              <li key={group}>{group}</li>
            ))}
          </ul>
        </Reveal>
      </div>

      {/* =========================================================
          DECOR BOTTOM RSVP TRANSITION CLUSTER
         ========================================================= */}
      <div className="decor-bottom-rsvp relative w-full h-[15rem] mt-[9rem] pointer-events-none">
        <Reveal direction="fade" className="absolute inset-x-0 top-0 w-full">
          <img src={JAVANESE_ASSETS.batikCorak} alt="" aria-hidden="true" className="w-full h-auto block" />
        </Reveal>

        <Reveal
          direction="up"
          sway="anim_center"
          swayDurationSeconds={7}
          className="absolute -left-[20%] -top-[60%] w-[55%]"
        >
          <img src={JAVANESE_ASSETS.wayangGunung} alt="" aria-hidden="true" className="w-full h-auto block" />
        </Reveal>

        <Reveal
          direction="left"
          sway="anim_left"
          swayDurationSeconds={6}
          className="absolute -left-[5%] top-0 w-[55%]"
        >
          <img src={JAVANESE_ASSETS.leavesLarge} alt="" aria-hidden="true" className="w-full h-auto block" />
        </Reveal>

        <Reveal
          direction="left"
          sway="anim_left"
          swayDurationSeconds={8}
          className="absolute -left-[18%] top-[30%] z-[2] w-[40%]"
        >
          <img src={JAVANESE_ASSETS.rose} alt="" aria-hidden="true" className="w-full h-auto block rotate-[30deg]" />
        </Reveal>

        <Reveal
          direction="right"
          sway="anim_right"
          swayDurationSeconds={7}
          className="absolute -right-[35%] top-0 w-[70%]"
        >
          <img
            src={JAVANESE_ASSETS.branchFlower}
            alt=""
            aria-hidden="true"
            className="w-full h-auto block -scale-x-100 rotate-[45deg]"
          />
        </Reveal>

        <Reveal
          direction="right"
          sway="anim_right"
          swayDurationSeconds={6}
          className="absolute -right-[22%] -top-[55%] z-[4] w-[60%]"
        >
          <img src={JAVANESE_ASSETS.bangao} alt="" aria-hidden="true" className="w-full h-auto block" />
        </Reveal>
      </div>
    </section>
  );
};
