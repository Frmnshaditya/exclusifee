import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  Copy,
  Check,
  KeyRound,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { parseScannedQrPayload } from '../utils/qrInvitationLogic';

interface CheckinGuestInfo {
  guestName: string;
  token: string;
  category: string;
  quota: number;
  status: 'BELUM_HADIR' | 'HADIR';
  checkedInAt: string;
  note: string;
  invitationUrl?: string;
}

interface ValidationState {
  scannedUrl: string;
  valid: boolean;
  alreadyCheckedIn: boolean;
  error?: string;
  guest?: CheckinGuestInfo;
}

interface CheckinScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CheckinScannerModal: React.FC<CheckinScannerModalProps> = ({
  isOpen,
  onClose,
}) => {
  // Keep staff Bearer token strictly in React memory (never localStorage/sessionStorage)
  const [staffToken, setStaffToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    envConfigured: boolean;
    claimed: boolean;
    appsScriptConnected: boolean;
  }>({
    loading: true,
    envConfigured: false,
    claimed: false,
    appsScriptConnected: false,
  });

  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<'scan' | 'guests'>('scan');

  // Scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualUrlInput, setManualUrlInput] = useState('');
  const [staffNote, setStaffNote] = useState('');
  const [validating, setValidating] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [validation, setValidation] = useState<ValidationState | null>(null);
  const [confirmSuccessMsg, setConfirmSuccessMsg] = useState<string | null>(null);

  // Guest list & link builder state
  const [guests, setGuests] = useState<CheckinGuestInfo[]>([]);
  const [guestSource, setGuestSource] = useState<string>('');
  const [loadingGuests, setLoadingGuests] = useState(false);
  const [newGuestName, setNewGuestName] = useState('');
  const [newGuestCategory, setNewGuestCategory] = useState('VIP');
  const [newGuestQuota, setNewGuestQuota] = useState(2);
  const [creatingGuest, setCreatingGuest] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [guestError, setGuestError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopCamera();
    };
  }, [isOpen, onClose, stopCamera]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setAuthStatus((prev) => ({ ...prev, loading: true }));
    fetch('/api/checkin/auth-status')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setAuthStatus({
          loading: false,
          envConfigured: Boolean(data.envConfigured),
          claimed: Boolean(data.claimed),
          appsScriptConnected: Boolean(data.appsScriptConnected),
        });
      })
      .catch(() => {
        if (!active) return;
        setAuthStatus((prev) => ({ ...prev, loading: false }));
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  const fetchGuests = useCallback(async (tokenToUse: string) => {
    setLoadingGuests(true);
    setGuestError(null);
    try {
      const res = await fetch('/api/checkin/guests', {
        headers: { Authorization: `Bearer ${tokenToUse}` },
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) setStaffToken(null);
        setGuestError(data.error || 'Gagal memuat daftar tamu.');
        return;
      }
      setGuests(Array.isArray(data.guests) ? data.guests : []);
      setGuestSource(data.source || '');
    } catch {
      setGuestError('Tidak dapat terhubung ke server.');
    } finally {
      setLoadingGuests(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && staffToken && activeTab === 'guests') {
      fetchGuests(staffToken);
    }
  }, [isOpen, staffToken, activeTab, fetchGuests]);

  const validateScannedPayload = useCallback(
    async (rawText: string) => {
      if (!staffToken) return;
      setConfirmSuccessMsg(null);
      const parsed = parseScannedQrPayload(rawText);
      if (!parsed.valid) {
        setValidation({
          scannedUrl: rawText,
          valid: false,
          alreadyCheckedIn: false,
          error: parsed.error || 'QR Code tidak valid.',
        });
        return;
      }

      setValidating(true);
      try {
        const res = await fetch('/api/checkin/validate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${staffToken}`,
          },
          body: JSON.stringify({ to: parsed.to, token: parsed.token }),
        });
        const data = await res.json();
        if (res.status === 401) {
          setStaffToken(null);
          return;
        }
        if (!res.ok || !data.valid) {
          setValidation({
            scannedUrl: parsed.url,
            valid: false,
            alreadyCheckedIn: Boolean(data.alreadyCheckedIn),
            error: data.error || 'Token tamu tidak valid.',
            guest: data.guest,
          });
          return;
        }
        setValidation({
          scannedUrl: parsed.url,
          valid: true,
          alreadyCheckedIn: Boolean(data.alreadyCheckedIn),
          guest: data.guest,
        });
      } catch {
        setValidation({
          scannedUrl: parsed.url,
          valid: false,
          alreadyCheckedIn: false,
          error: 'Gagal menghubungi server validasi.',
        });
      } finally {
        setValidating(false);
      }
    },
    [staffToken]
  );

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Kamera tidak tersedia pada browser ini. Gunakan upload PNG atau tempel URL.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      const scanCanvas = document.createElement('canvas');
      const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });

      const tick = () => {
        const video = videoRef.current;
        if (video && video.readyState === video.HAVE_ENOUGH_DATA && scanCtx) {
          scanCanvas.width = video.videoWidth;
          scanCanvas.height = video.videoHeight;
          scanCtx.drawImage(video, 0, 0, scanCanvas.width, scanCanvas.height);
          const imageData = scanCtx.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
          const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });
          if (decoded && decoded.data) {
            stopCamera();
            setManualUrlInput(decoded.data);
            void validateScannedPayload(decoded.data);
            return;
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      window.setTimeout(() => {
        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
          void videoRef.current.play().catch(() => {});
          rafRef.current = requestAnimationFrame(tick);
        }
      }, 60);
    } catch {
      setCameraError('Izin kamera ditolak atau tidak ditemukan. Gunakan upload gambar PNG atau tempel URL.');
      stopCamera();
    }
  };

  const handleFileDecode = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (!decoded?.data) {
          setValidation({
            scannedUrl: '',
            valid: false,
            alreadyCheckedIn: false,
            error: 'QR Code tidak terbaca dari gambar tersebut.',
          });
          return;
        }
        setManualUrlInput(decoded.data);
        void validateScannedPayload(decoded.data);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmCheckin = async () => {
    if (!staffToken || !validation?.valid || !validation.guest || confirming) return;
    setConfirming(true);
    setConfirmSuccessMsg(null);
    try {
      const parsed = parseScannedQrPayload(validation.scannedUrl);
      const res = await fetch('/api/checkin/confirm', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          to: parsed.to,
          token: validation.guest.token,
          note: staffNote.trim(),
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setStaffToken(null);
        return;
      }
      if (!res.ok || !data.ok) {
        setValidation((prev) =>
          prev
            ? {
                ...prev,
                alreadyCheckedIn: Boolean(data.alreadyCheckedIn),
                error: data.error || 'Gagal mengonfirmasi check-in.',
                guest: data.guest || prev.guest,
              }
            : null
        );
        return;
      }

      setValidation((prev) =>
        prev
          ? {
              ...prev,
              alreadyCheckedIn: true,
              guest: data.guest,
              error: undefined,
            }
          : null
      );
      setConfirmSuccessMsg(
        `Check-in ${data.guest?.guestName} berhasil disimpan pada ${data.checkedInAt}.`
      );
      setStaffNote('');
    } catch {
      setValidation((prev) =>
        prev ? { ...prev, error: 'Gagal menyimpan check-in ke server.' } : null
      );
    } finally {
      setConfirming(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim() || authSubmitting) return;
    setAuthSubmitting(true);
    setAuthError(null);
    const needsSetup = !authStatus.envConfigured && !authStatus.claimed;
    const endpoint = needsSetup ? '/api/checkin/auth/setup' : '/api/checkin/auth/login';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.accessToken) {
        setAuthError(data.error || 'Gagal memverifikasi passcode.');
        return;
      }
      setStaffToken(data.accessToken);
      setPasscodeInput('');
      setAuthStatus((prev) => ({ ...prev, claimed: true }));
    } catch {
      setAuthError('Tidak dapat terhubung ke server.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleCreateGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffToken || !newGuestName.trim() || creatingGuest) return;
    setCreatingGuest(true);
    setGuestError(null);
    try {
      const res = await fetch('/api/checkin/guests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          guestName: newGuestName.trim(),
          category: newGuestCategory,
          quota: newGuestQuota,
          baseUrl: `${window.location.origin}${window.location.pathname}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setGuestError(data.error || 'Gagal membuat tamu.');
        return;
      }
      setNewGuestName('');
      if (data.guest) {
        setGuests((prev) => [data.guest, ...prev]);
      } else {
        await fetchGuests(staffToken);
      }
    } catch {
      setGuestError('Gagal menghubungi server.');
    } finally {
      setCreatingGuest(false);
    }
  };

  const copyGuestLink = async (token: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      window.setTimeout(() => setCopiedToken(null), 2000);
    } catch {
      setCopiedToken(token);
      window.setTimeout(() => setCopiedToken(null), 2000);
    }
  };

  if (!isOpen) return null;

  const needsFirstRunSetup = !authStatus.envConfigured && !authStatus.claimed;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-portal-title"
      className="fixed inset-0 z-[1060] flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[520px] max-h-[92vh] overflow-y-auto rounded-2xl border border-[#f5ebd8]/25 bg-[#302218] p-5 sm:p-6 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup Portal Check-In"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white hover:text-[#302218] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mb-4 pr-10">
          <div className="flex items-center gap-2 text-[11px] font-black-body uppercase tracking-widest text-[#f5ebd8]/80 mb-1">
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Resepsionis Vowsss Digital</span>
          </div>
          <h2 id="checkin-portal-title" className="font-seasons text-[1.9rem] leading-tight text-white">
            Check-In Kehadiran Tamu
          </h2>
          <p className="text-[12px] font-light-body text-white/75 mt-1">
            {authStatus.appsScriptConnected
              ? 'Terhubung langsung ke Google Sheets & Google Apps Script.'
              : 'Mode preview database lokal (siap dihubungkan ke Google Apps Script URL).'}
          </p>
        </div>

        {authStatus.loading ? (
          <p className="py-8 text-center text-[13px] text-white/75">Memeriksa sesi petugas...</p>
        ) : !staffToken ? (
          <form onSubmit={handleAuthSubmit} className="space-y-4 rounded-xl border border-white/15 bg-white/5 p-4">
            <div className="flex items-start gap-2.5">
              <KeyRound className="h-5 w-5 text-[#f5ebd8] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="text-[14px] font-bold text-white">
                  {needsFirstRunSetup ? 'Buat Passcode Petugas Check-In' : 'Masuk Petugas Check-In'}
                </h3>
                <p className="text-[12px] font-light-body text-white/75 mt-0.5">
                  {needsFirstRunSetup
                    ? 'Atur passcode awal resepsionis (min. 4 karakter) agar hanya petugas yang dapat mengonfirmasi kehadiran.'
                    : 'Masukkan passcode resepsionis untuk memindai QR Code dan mencatat kehadiran.'}
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="staff-passcode" className="sr-only">
                Passcode Petugas
              </label>
              <input
                id="staff-passcode"
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={needsFirstRunSetup ? 'Buat passcode (min. 4 karakter)' : 'Masukkan passcode petugas'}
                className="w-full rounded-lg border border-white/20 bg-white/10 px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/45 focus:outline-none focus:border-white"
              />
            </div>

            {authError && (
              <p role="alert" className="text-[12px] text-amber-200">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full rounded-full bg-white text-[#302218] py-2.5 min-h-[44px] text-[13px] font-bold uppercase tracking-wide cursor-pointer hover:bg-[#f5ebd8] transition-colors border-0"
            >
              {authSubmitting
                ? 'Memproses...'
                : needsFirstRunSetup
                ? 'Simpan & Buka Scanner'
                : 'Buka Scanner Check-In'}
            </button>
          </form>
        ) : (
          <div>
            {/* Navigation Tabs */}
            <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-black/25 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('scan')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[13px] font-regular-body cursor-pointer transition-colors ${
                  activeTab === 'scan'
                    ? 'bg-white text-[#302218] font-bold'
                    : 'text-white/80 hover:text-white bg-transparent'
                }`}
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>Scan QR Tamu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setActiveTab('guests');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[13px] font-regular-body cursor-pointer transition-colors ${
                  activeTab === 'guests'
                    ? 'bg-white text-[#302218] font-bold'
                    : 'text-white/80 hover:text-white bg-transparent'
                }`}
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>Daftar Tamu &amp; Link</span>
              </button>
            </div>

            {activeTab === 'scan' ? (
              <div className="space-y-4">
                {/* Camera & File Scan Controls */}
                <div className="grid grid-cols-2 gap-2.5">
                  {cameraActive ? (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="flex items-center justify-center gap-2 rounded-xl border border-amber-200/50 bg-amber-950/50 py-2.5 px-3 text-[13px] font-bold text-amber-100 cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      <span>Hentikan Kamera</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startCamera}
                      className="flex items-center justify-center gap-2 rounded-xl bg-white text-[#302218] py-2.5 px-3 text-[13px] font-bold cursor-pointer hover:bg-[#f5ebd8] transition-colors border-0"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>Pindai Kamera</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 py-2.5 px-3 text-[13px] font-regular-body text-white cursor-pointer hover:bg-white/20 transition-colors"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>Upload PNG QR</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileDecode}
                    className="hidden"
                  />
                </div>

                {cameraActive && (
                  <div className="relative overflow-hidden rounded-xl border border-white/20 bg-black">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="h-[230px] w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="h-40 w-40 rounded-xl border-2 border-white/85 shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]" />
                    </div>
                  </div>
                )}

                {cameraError && (
                  <p className="text-[12px] text-amber-200">{cameraError}</p>
                )}

                {/* Paste or type scanned invitation URL */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void validateScannedPayload(manualUrlInput);
                  }}
                  className="flex gap-2"
                >
                  <label htmlFor="manual-qr-url" className="sr-only">
                    URL hasil pindai QR
                  </label>
                  <input
                    id="manual-qr-url"
                    type="text"
                    value={manualUrlInput}
                    onChange={(e) => setManualUrlInput(e.target.value)}
                    placeholder="Tempel URL QR (contoh: https://.../?to=hadi&token=...)"
                    className="flex-1 min-w-0 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-[13px] text-white placeholder:text-white/45 focus:outline-none focus:border-white"
                  />
                  <button
                    type="submit"
                    disabled={validating || !manualUrlInput.trim()}
                    className="rounded-lg bg-[#f5ebd8] px-3.5 py-2 text-[12px] font-bold text-[#302218] cursor-pointer hover:bg-white transition-colors shrink-0 border-0 disabled:opacity-50"
                  >
                    {validating ? '...' : 'Cek'}
                  </button>
                </form>

                {/* Validation Result Card */}
                {validation && (
                  <div
                    className={`rounded-xl border p-4 ${
                      validation.valid && !validation.alreadyCheckedIn
                        ? 'border-emerald-300/40 bg-emerald-950/35'
                        : validation.valid && validation.alreadyCheckedIn
                        ? 'border-amber-300/40 bg-amber-950/35'
                        : 'border-red-300/40 bg-red-950/35'
                    }`}
                  >
                    {validation.valid && validation.guest ? (
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-black-body uppercase tracking-wider text-white/75">
                              {validation.alreadyCheckedIn ? 'Status: Sudah Check-In' : 'Identitas Tamu Terverifikasi'}
                            </p>
                            <h3 className="font-seasons text-[1.6rem] text-white leading-tight">
                              {validation.guest.guestName}
                            </h3>
                          </div>
                          {validation.alreadyCheckedIn ? (
                            <CheckCircle2 className="h-6 w-6 text-amber-300 shrink-0" aria-hidden="true" />
                          ) : (
                            <ShieldCheck className="h-6 w-6 text-emerald-300 shrink-0" aria-hidden="true" />
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[12px] text-white/90">
                          <div className="rounded-lg bg-black/25 px-3 py-2">
                            <span className="block text-[10px] uppercase text-white/60">Kategori</span>
                            <span className="font-bold">{validation.guest.category}</span>
                          </div>
                          <div className="rounded-lg bg-black/25 px-3 py-2">
                            <span className="block text-[10px] uppercase text-white/60">Kuota Tamu</span>
                            <span className="font-bold">{validation.guest.quota} Orang</span>
                          </div>
                          <div className="rounded-lg bg-black/25 px-3 py-2 col-span-2 flex items-center justify-between">
                            <span className="text-[11px] text-white/65">Token: {validation.guest.token}</span>
                            <span className="font-bold">
                              {validation.alreadyCheckedIn ? `HADIR · ${validation.guest.checkedInAt}` : 'BELUM HADIR'}
                            </span>
                          </div>
                        </div>

                        {confirmSuccessMsg && (
                          <p role="status" className="text-[12px] font-bold text-emerald-200">
                            {confirmSuccessMsg}
                          </p>
                        )}

                        {validation.error && (
                          <p role="alert" className="text-[12px] text-amber-200">
                            {validation.error}
                          </p>
                        )}

                        {!validation.alreadyCheckedIn ? (
                          <div className="space-y-2.5 pt-1">
                            <input
                              type="text"
                              value={staffNote}
                              onChange={(e) => setStaffNote(e.target.value)}
                              placeholder="Catatan petugas (opsional, misal: hadir 2 orang)"
                              className="w-full rounded-lg border border-white/20 bg-black/25 px-3 py-2 text-[12px] text-white placeholder:text-white/45 focus:outline-none focus:border-white"
                            />
                            <button
                              type="button"
                              onClick={handleConfirmCheckin}
                              disabled={confirming}
                              className="w-full rounded-full bg-white text-[#302218] py-2.5 min-h-[44px] text-[13px] font-bold uppercase tracking-wide cursor-pointer hover:bg-[#f5ebd8] transition-colors border-0 disabled:opacity-60"
                            >
                              {confirming ? 'Menyimpan Waktu Hadir...' : 'Konfirmasi Check-In'}
                            </button>
                          </div>
                        ) : (
                          <div className="rounded-lg bg-black/30 px-3 py-2 text-[12px] text-amber-100">
                            Satu token hanya berlaku untuk satu kali check-in. Tamu ini sudah tercatat hadir pada{' '}
                            <strong>{validation.guest.checkedInAt}</strong>.
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-start gap-2.5">
                        <ShieldAlert className="h-5 w-5 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <p className="text-[13px] font-bold text-red-100">Validasi QR Gagal</p>
                          <p className="text-[12px] text-red-200/90 mt-0.5">
                            {validation.error || 'Token tidak valid atau sudah diubah.'}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Create Guest & Generate Token Form */}
                <form
                  onSubmit={handleCreateGuest}
                  className="rounded-xl border border-white/15 bg-white/5 p-3.5 space-y-2.5"
                >
                  <p className="text-[12px] font-bold text-[#f5ebd8]">
                    Tambah Tamu &amp; Buat Token Unik Otomatis
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newGuestName}
                      onChange={(e) => setNewGuestName(e.target.value)}
                      placeholder="Nama tamu (mis: Hadi)"
                      className="sm:col-span-2 rounded-lg border border-white/20 bg-black/25 px-3 py-2 text-[13px] text-white placeholder:text-white/45 focus:outline-none focus:border-white"
                    />
                    <div className="flex gap-2">
                      <select
                        value={newGuestCategory}
                        onChange={(e) => setNewGuestCategory(e.target.value)}
                        aria-label="Kategori tamu"
                        className="flex-1 rounded-lg border border-white/20 bg-[#3d2c20] px-2 py-2 text-[12px] text-white"
                      >
                        <option value="VIP">VIP</option>
                        <option value="Keluarga">Keluarga</option>
                        <option value="Tamu Undangan">Reguler</option>
                      </select>
                      <select
                        value={newGuestQuota}
                        onChange={(e) => setNewGuestQuota(Number(e.target.value))}
                        aria-label="Kuota tamu"
                        className="w-14 rounded-lg border border-white/20 bg-[#3d2c20] px-2 py-2 text-[12px] text-white"
                      >
                        {[1, 2, 3, 4].map((q) => (
                          <option key={q} value={q}>
                            {q}x
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={creatingGuest || !newGuestName.trim()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white text-[#302218] px-4 py-2 text-[12px] font-bold cursor-pointer hover:bg-[#f5ebd8] transition-colors border-0 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{creatingGuest ? 'Membuat Token...' : 'Buat Link & Token Undangan'}</span>
                  </button>
                </form>

                {guestError && <p className="text-[12px] text-amber-200">{guestError}</p>}

                <div className="flex items-center justify-between text-[11px] text-white/70">
                  <span>
                    Sumber: {guestSource === 'google_sheets' ? 'Google Sheets' : 'Mirror Database Lokal'} ({guests.length} tamu)
                  </span>
                  <button
                    type="button"
                    onClick={() => staffToken && fetchGuests(staffToken)}
                    className="inline-flex items-center gap-1 text-[#f5ebd8] hover:underline bg-transparent border-0 cursor-pointer text-[11px]"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingGuests ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>Refresh</span>
                  </button>
                </div>

                {/* Guest Table */}
                <div className="max-h-[260px] overflow-y-auto space-y-2 pr-1">
                  {guests.map((g) => {
                    const shareUrl =
                      g.invitationUrl ||
                      `${window.location.origin}/?to=${encodeURIComponent(g.guestName)}&token=${encodeURIComponent(g.token)}`;
                    const isCopied = copiedToken === g.token;
                    return (
                      <div
                        key={g.token}
                        className="rounded-xl border border-white/15 bg-black/25 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[13px] text-white truncate">
                              {g.guestName}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                g.status === 'HADIR'
                                  ? 'bg-emerald-900/70 text-emerald-200'
                                  : 'bg-white/10 text-[#f5ebd8]'
                              }`}
                            >
                              {g.status === 'HADIR' ? 'HADIR' : 'BELUM HADIR'}
                            </span>
                          </div>
                          <p className="text-[11px] text-white/65 truncate mt-0.5">
                            Token: {g.token} · {g.category} ({g.quota} org)
                            {g.checkedInAt ? ` · ${g.checkedInAt}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => copyGuestLink(g.token, shareUrl)}
                            className="inline-flex items-center gap-1 rounded-full bg-white text-[#302218] px-3 py-1.5 text-[11px] font-bold cursor-pointer border-0"
                          >
                            {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            <span>{isCopied ? 'Tersalin' : 'Link'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('scan');
                              setManualUrlInput(shareUrl);
                              void validateScannedPayload(shareUrl);
                            }}
                            className="rounded-full border border-white/25 bg-transparent px-2.5 py-1.5 text-[11px] text-white cursor-pointer hover:bg-white/15"
                          >
                            Uji Scan
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
