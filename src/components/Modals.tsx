import React, { useEffect, useState } from 'react';
import { X, Copy, Check, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { INVITATION_DATA, LoveStoryItem } from '../data/invitationData';
import {
  RsvpAttendance,
  validateRsvpInput,
} from '../utils/invitationLogic';

/* =========================================================
   RSVP RESERVATION MODAL
   ========================================================= */
interface RsvpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitRsvp: (payload: {
    name: string;
    phone: string;
    attendance: RsvpAttendance;
    guestCount: number;
  }) => void;
}

export const RsvpModal: React.FC<RsvpModalProps> = ({
  isOpen,
  onClose,
  onSubmitRsvp,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [attendance, setAttendance] = useState<RsvpAttendance>('hadir');
  const [guestCount, setGuestCount] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateRsvpInput({ name, phone, attendance, guestCount });
    if (!check.valid) {
      setError(check.error || 'Please complete your reservation details.');
      return;
    }
    setError(null);
    onSubmitRsvp({
      name: name.trim(),
      phone: phone.trim(),
      attendance,
      guestCount: attendance === 'hadir' ? guestCount : 0,
    });
    setSuccess(true);
    window.setTimeout(() => {
      setSuccess(false);
      setName('');
      setPhone('');
      setGuestCount(1);
      onClose();
    }, 1200);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rsvp-modal-title"
      className="fixed inset-0 z-[1050] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[440px] rounded-2xl bg-[#302218] border border-white/15 p-6 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close RSVP modal"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white hover:text-[#302218] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <h2 id="rsvp-modal-title" className="font-seasons text-[2rem] text-white mb-1">
          Reservation (RSVP)
        </h2>
        <p className="text-[13px] font-light-body text-white/75 mb-5">
          Confirm your attendance for the wedding of {INVITATION_DATA.coupleTitle}.
        </p>

        {success ? (
          <div className="rounded-xl bg-white/10 p-5 text-center">
            <p className="text-[15px] font-regular-body text-white">
              Thank you! Your RSVP has been recorded.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="rsvp-name" className="block text-[12px] font-light-body text-white/80 mb-1">
                Full Name
              </label>
              <input
                id="rsvp-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-lg border border-white/20 bg-white/10 px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/45 focus:outline-none focus:border-white"
              />
            </div>

            <div>
              <label htmlFor="rsvp-phone" className="block text-[12px] font-light-body text-white/80 mb-1">
                Phone / WhatsApp
              </label>
              <input
                id="rsvp-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full rounded-lg border border-white/20 bg-white/10 px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/45 focus:outline-none focus:border-white"
              />
            </div>

            <div>
              <span className="block text-[12px] font-light-body text-white/80 mb-1.5">
                Will you attend?
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAttendance('hadir')}
                  className={`rounded-lg py-2.5 px-3 text-[13px] font-regular-body border transition-colors cursor-pointer ${
                    attendance === 'hadir'
                      ? 'bg-white text-[#302218] border-white font-bold'
                      : 'bg-transparent text-white border-white/25 hover:border-white/60'
                  }`}
                >
                  Yes, I will attend
                </button>
                <button
                  type="button"
                  onClick={() => setAttendance('tidak_hadir')}
                  className={`rounded-lg py-2.5 px-3 text-[13px] font-regular-body border transition-colors cursor-pointer ${
                    attendance === 'tidak_hadir'
                      ? 'bg-white text-[#302218] border-white font-bold'
                      : 'bg-transparent text-white border-white/25 hover:border-white/60'
                  }`}
                >
                  Unable to attend
                </button>
              </div>
            </div>

            {attendance === 'hadir' && (
              <div>
                <label htmlFor="rsvp-guests" className="block text-[12px] font-light-body text-white/80 mb-1">
                  Number of Guests
                </label>
                <select
                  id="rsvp-guests"
                  value={guestCount}
                  onChange={(e) => setGuestCount(Number(e.target.value))}
                  className="w-full rounded-lg border border-white/20 bg-[#3d2c20] px-3.5 py-2.5 text-[14px] text-white focus:outline-none focus:border-white"
                >
                  {[1, 2, 3, 4, 5].map((num) => (
                    <option key={num} value={num}>
                      {num} {num === 1 ? 'Guest' : 'Guests'}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {error && (
              <p role="alert" className="text-[13px] text-amber-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-full bg-white text-[#302218] py-3 min-h-[44px] text-[14px] font-bold uppercase tracking-wide cursor-pointer hover:bg-white/90 transition-colors border-0"
            >
              Confirm Reservation
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

/* =========================================================
   DIGITAL GIFT / AMPLOP DIGITAL MODAL
   ========================================================= */
interface GiftModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GiftModal: React.FC<GiftModalProps> = ({ isOpen, onClose }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const copyAccount = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2200);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gift-modal-title"
      className="fixed inset-0 z-[1050] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[440px] rounded-2xl bg-[#302218] border border-white/15 p-6 text-white shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Digital Gift modal"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white hover:text-[#302218] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <h2 id="gift-modal-title" className="font-seasons text-[2rem] text-white mb-1">
          Wedding Gift
        </h2>
        <p className="text-[13px] font-light-body text-white/80 mb-5 leading-relaxed">
          Your blessing and presence are our greatest gift. Should you wish to share a token of love, you may send it via the details below.
        </p>

        <div className="space-y-3 mb-5">
          {INVITATION_DATA.bankAccounts.map((acc) => {
            const isCopied = copiedId === acc.id;
            return (
              <div
                key={acc.id}
                className="rounded-xl border border-white/15 bg-white/5 p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-[12px] font-black-body uppercase tracking-wider text-white/75 m-0">
                    {acc.bankName}
                  </p>
                  <p className="text-[17px] font-regular-body tabular-nums text-white my-0.5">
                    {acc.accountNumber}
                  </p>
                  <p className="text-[12px] font-light-body text-white/75 m-0">
                    a.n {acc.accountHolder}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyAccount(acc.id, acc.accountNumber)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#302218] px-3.5 py-2 text-[12px] font-bold cursor-pointer hover:bg-white/90 transition-colors shrink-0 border-0"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-white/15 bg-white/5 p-4">
          <div className="flex items-center gap-1.5 text-[12px] font-black-body uppercase tracking-wider text-white/80 mb-1">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Send Physical Gift</span>
          </div>
          <p className="text-[13px] font-regular-body text-white mb-0.5">
            {INVITATION_DATA.giftAddress.recipient} ({INVITATION_DATA.giftAddress.phone})
          </p>
          <p className="text-[12px] font-light-body text-white/80 m-0 leading-relaxed">
            {INVITATION_DATA.giftAddress.address}
          </p>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   LOVE STORY READER MODAL
   ========================================================= */
interface StoryModalProps {
  story: LoveStoryItem | null;
  onClose: () => void;
}

export const StoryModal: React.FC<StoryModalProps> = ({ story, onClose }) => {
  useEffect(() => {
    if (!story) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [story, onClose]);

  if (!story) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-modal-title"
      className="fixed inset-0 z-[1050] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[420px] rounded-2xl bg-[#302218] border border-white/15 overflow-hidden text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close story modal"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white hover:bg-white hover:text-[#302218] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="h-64 w-full overflow-hidden">
          <img
            src={story.imageUrl}
            alt={story.title}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-top"
          />
        </div>

        <div className="p-6 text-center">
          <p className="text-[12px] font-light-body tracking-widest text-white/70 uppercase mb-1">
            {story.date}
          </p>
          <h2 id="story-modal-title" className="font-seasons text-[1.9rem] text-white mb-3">
            {story.title}
          </h2>
          <p className="text-[14px] font-light-body leading-relaxed text-white/90 m-0">
            {story.description}
          </p>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   GALLERY LIGHTBOX MODAL
   ========================================================= */
interface GalleryLightboxProps {
  photoIndex: number | null;
  photos: string[];
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}

export const GalleryLightbox: React.FC<GalleryLightboxProps> = ({
  photoIndex,
  photos,
  onClose,
  onChangeIndex,
}) => {
  useEffect(() => {
    if (photoIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onChangeIndex((photoIndex + 1) % photos.length);
      if (e.key === 'ArrowLeft') onChangeIndex((photoIndex - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photoIndex, photos.length, onClose, onChangeIndex]);

  if (photoIndex === null) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gallery photo preview"
      className="fixed inset-0 z-[1060] flex items-center justify-center bg-black/90 p-4"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close gallery preview"
        className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white hover:text-[#302218] transition-colors cursor-pointer"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onChangeIndex((photoIndex - 1 + photos.length) % photos.length);
        }}
        aria-label="Previous photo"
        className="absolute left-3 sm:left-6 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white hover:text-[#302218] transition-colors cursor-pointer"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>

      <div
        className="max-h-[82vh] max-w-[90vw] overflow-hidden rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={photos[photoIndex]}
          alt={`Gallery preview ${photoIndex + 1}`}
          referrerPolicy="no-referrer"
          className="max-h-[82vh] max-w-[90vw] object-contain"
        />
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onChangeIndex((photoIndex + 1) % photos.length);
        }}
        aria-label="Next photo"
        className="absolute right-3 sm:right-6 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white hover:text-[#302218] transition-colors cursor-pointer"
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
};
