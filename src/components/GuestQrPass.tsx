import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode, ShieldCheck, AlertCircle, X, CheckCircle2 } from 'lucide-react';
import { INVITATION_DATA } from '../data/invitationData';
import { generateHighResQrCardPng } from '../utils/qrInvitationLogic';
import { Reveal } from './Reveal';

export interface GuestTokenStatus {
  loading: boolean;
  hasToken: boolean;
  isTokenVerified: boolean;
  alreadyCheckedIn: boolean;
  checkedInAt: string;
}

interface GuestQrCardProps {
  guestName: string;
  hasPersonalGuest: boolean;
  token: string;
  invitationUrl: string;
  tokenStatus: GuestTokenStatus;
  compact?: boolean;
}

export const GuestQrCard: React.FC<GuestQrCardProps> = ({
  guestName,
  hasPersonalGuest,
  token,
  invitationUrl,
  tokenStatus,
  compact = false,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(invitationUrl, {
      width: 560,
      margin: 3,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [invitationUrl]);

  const handleDownloadPng = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const cardPngUrl = await generateHighResQrCardPng({
        invitationUrl,
        guestDisplayName: guestName,
        coupleTitle: INVITATION_DATA.coupleTitle,
        eventDate: INVITATION_DATA.fullDateLabel,
      });
      const safeSlug = guestName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'tamu';
      const link = document.createElement('a');
      link.href = cardPngUrl;
      link.download = `qr-kehadiran-${safeSlug}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className={`mx-auto w-full max-w-[420px] rounded-[18px] border border-[#f5ebd8]/30 bg-[#251a12]/95 text-center text-white shadow-xl ${
        compact ? 'p-5' : 'px-6 py-7'
      }`}
    >
      <div className="mb-3 flex items-center justify-center gap-2 text-[#f5ebd8]/85">
        <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="text-[11px] font-black-body uppercase tracking-[0.2em]">
          Undangan Personal
        </span>
      </div>

      <h2 className="font-seasons text-[1.95rem] leading-tight text-white mb-1">
        QR Code Kehadiran
      </h2>

      <p className="text-[12px] font-light-body text-[#f5ebd8]/75 mb-1">
        {hasPersonalGuest ? 'Kepada Yth. Tamu Undangan:' : 'Kartu Akses Tamu:'}
      </p>
      <p
        data-testid="qr-guest-name"
        className="font-seasons text-[1.5rem] text-[#f5ebd8] leading-snug mb-4 break-words"
      >
        {guestName}
      </p>

      {/* High-contrast white quiet-zone box so Android & iPhone cameras read reliably */}
      <div className="mx-auto mb-4 inline-flex items-center justify-center rounded-2xl bg-white p-3.5 shadow-md">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`QR Code Kehadiran untuk ${guestName}`}
            className={`${compact ? 'h-[190px] w-[190px]' : 'h-[210px] w-[210px]'} block`}
          />
        ) : (
          <div className="flex h-[210px] w-[210px] items-center justify-center text-[12px] text-[#302218]">
            Memuat QR Code...
          </div>
        )}
      </div>

      {/* Security / verification indicator */}
      <div className="mb-3 flex justify-center">
        {token ? (
          tokenStatus.alreadyCheckedIn ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/40 bg-emerald-950/60 px-3 py-1 text-[11px] font-regular-body text-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Sudah Check-In ({tokenStatus.checkedInAt || 'Tercatat'})</span>
            </span>
          ) : tokenStatus.isTokenVerified ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f5ebd8]/35 bg-[#302218] px-3 py-1 text-[11px] font-regular-body text-[#f5ebd8]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
              <span>Token Terverifikasi · 1x Check-In</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f5ebd8]/25 bg-[#302218] px-3 py-1 text-[11px] font-regular-body text-[#f5ebd8]/85">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Token: {token}</span>
            </span>
          )
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/30 bg-[#302218] px-3 py-1 text-[11px] font-light-body text-amber-100/90">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Tambahkan ?to=nama&amp;token=TOKEN_UNIK untuk validasi check-in</span>
          </span>
        )}
      </div>

      <p className="mx-auto max-w-[300px] text-[13px] font-light-body leading-relaxed text-white/90 mb-5">
        Tunjukkan QR Code ini kepada petugas saat tiba di lokasi acara
      </p>

      <button
        type="button"
        onClick={handleDownloadPng}
        disabled={!qrDataUrl || downloading}
        className="inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#302218] px-6 py-2.5 min-h-[44px] text-[13px] font-bold tracking-wide cursor-pointer hover:bg-[#f5ebd8] transition-colors disabled:opacity-50 border-0"
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{downloading ? 'Menyiapkan PNG...' : 'Unduh QR Code (PNG)'}</span>
      </button>
    </div>
  );
};

interface GuestQrSectionProps {
  guestName: string;
  hasPersonalGuest: boolean;
  token: string;
  invitationUrl: string;
  tokenStatus: GuestTokenStatus;
}

export const GuestQrSection: React.FC<GuestQrSectionProps> = (props) => {
  return (
    <section
      id="qr-kehadiran"
      aria-label="QR Code Kehadiran"
      className="relative w-full bg-[#302218] pb-12 pt-2 px-4 sm:px-6 overflow-x-clip"
    >
      <Reveal direction="up">
        <GuestQrCard {...props} />
      </Reveal>
    </section>
  );
};

interface CoverQrBadgeProps {
  guestName: string;
  invitationUrl: string;
  onOpenModal: () => void;
}

export const CoverQrMiniTrigger: React.FC<CoverQrBadgeProps> = ({
  guestName,
  invitationUrl,
  onOpenModal,
}) => {
  const [thumbUrl, setThumbUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(invitationUrl, {
      width: 120,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#302218', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setThumbUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [invitationUrl]);

  return (
    <button
      type="button"
      onClick={onOpenModal}
      aria-label={`Buka QR Code Kehadiran untuk ${guestName}`}
      className="inline-flex items-center gap-3 rounded-2xl border border-[#f5ebd8]/45 bg-[#302218]/80 px-3.5 py-2 text-left text-white shadow-lg backdrop-blur-[4px] cursor-pointer hover:bg-[#302218]/95 transition-colors"
    >
      {thumbUrl ? (
        <img
          src={thumbUrl}
          alt=""
          aria-hidden="true"
          className="h-10 w-10 rounded-lg bg-white p-0.5 shrink-0"
        />
      ) : (
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#302218] shrink-0">
          <QrCode className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <div className="min-w-0">
        <span className="block text-[10px] font-black-body uppercase tracking-wider text-[#f5ebd8]/80">
          QR Code Kehadiran
        </span>
        <span className="block truncate max-w-[175px] text-[13px] font-seasons text-white">
          {guestName}
        </span>
      </div>
    </button>
  );
};

interface GuestQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  guestName: string;
  hasPersonalGuest: boolean;
  token: string;
  invitationUrl: string;
  tokenStatus: GuestTokenStatus;
}

export const GuestQrModal: React.FC<GuestQrModalProps> = ({
  isOpen,
  onClose,
  ...cardProps
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="QR Code Kehadiran"
      className="fixed inset-0 z-[1055] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[430px]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup QR Code"
          className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white hover:text-[#302218] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
        <GuestQrCard {...cardProps} compact />
      </div>
    </div>
  );
};
