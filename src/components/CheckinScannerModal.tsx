import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Keyboard,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SwitchCamera,
  Users,
  X,
} from 'lucide-react';
import { INVITATION_DATA } from '../data/invitationData';
import { parseScannedQrPayload } from '../utils/qrInvitationLogic';

interface CheckinGuestInfo {
  event_id?: string;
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

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorInstance {
  detect: (source: ImageBitmapSource) => Promise<DetectedBarcode[]>;
}

type BarcodeDetectorConstructor = new (options?: {
  formats?: string[];
}) => BarcodeDetectorInstance;

function describeCameraError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Izin kamera ditolak oleh browser. Izinkan akses kamera pada ikon gembok di address bar lalu tekan Muat Ulang Kamera.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Kamera tidak ditemukan pada perangkat ini.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Kamera sedang digunakan aplikasi lain. Tutup aplikasi lain lalu tekan Muat Ulang Kamera.';
  }
  if (name === 'SecurityError') {
    return 'Akses kamera memerlukan koneksi HTTPS yang aman.';
  }
  return 'Tidak dapat mengaktifkan kamera pada browser ini. Pastikan izin kamera aktif lalu muat ulang.';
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

  // Camera & scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [streamVersion, setStreamVersion] = useState(0);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [showManualInput, setShowManualInput] = useState(false);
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
  const cameraStartingRef = useRef(false);
  const staffTokenRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    staffTokenRef.current = staffToken;
  }, [staffToken]);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    cameraStartingRef.current = false;
    setCameraStarting(false);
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
      const activeToken = staffTokenRef.current;
      if (!activeToken) return;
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
            Authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify({
            to: parsed.to,
            token: parsed.token,
            event_id: parsed.eventId || INVITATION_DATA.eventId,
          }),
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
    []
  );

  const startCamera = useCallback(
    async (preferredFacing: 'environment' | 'user' = facingMode) => {
      if (cameraStartingRef.current) return;
      cameraStartingRef.current = true;
      setCameraStarting(true);
      setCameraError(null);

      // Clean any prior stream before opening a new one
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        cameraStartingRef.current = false;
        setCameraStarting(false);
        setCameraActive(false);
        setCameraError(
          'Browser atau koneksi saat ini tidak mendukung akses kamera langsung.'
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: preferredFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch (constraintErr) {
          const name = constraintErr instanceof DOMException ? constraintErr.name : '';
          if (
            name === 'OverconstrainedError' ||
            name === 'ConstraintNotSatisfiedError' ||
            name === 'NotFoundError'
          ) {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          } else {
            throw constraintErr;
          }
        }

        if (!mountedRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        cameraStartingRef.current = false;
        setCameraStarting(false);
        setCameraActive(true);
        setStreamVersion((v) => v + 1);
      } catch (err) {
        if (!mountedRef.current) return;
        cameraStartingRef.current = false;
        setCameraStarting(false);
        setCameraActive(false);
        setCameraError(describeCameraError(err));
      }
    },
    [facingMode]
  );

  // Attach MediaStream to mounted <video> element and run QR frame decoder loop
  useEffect(() => {
    if (!cameraActive || !streamRef.current || !videoRef.current) return;

    const video = videoRef.current;
    const stream = streamRef.current;
    let cancelled = false;

    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    video.setAttribute('playsinline', 'true');
    video.muted = true;
    void video.play().catch(() => {});

    const scanCanvas = document.createElement('canvas');
    const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });

    const BarcodeDetectorApi =
      typeof window !== 'undefined'
        ? (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor })
            .BarcodeDetector
        : undefined;

    let nativeDetector: BarcodeDetectorInstance | null = null;
    if (BarcodeDetectorApi) {
      try {
        nativeDetector = new BarcodeDetectorApi({ formats: ['qr_code'] });
      } catch {
        nativeDetector = null;
      }
    }

    let lastScanAt = 0;
    let detecting = false;

    const handleDecoded = (decodedText: string) => {
      if (cancelled) return;
      cancelled = true;
      stopCamera();
      setManualUrlInput(decodedText);
      void validateScannedPayload(decodedText);
    };

    const tick = (now: number) => {
      if (cancelled) return;

      if (
        !detecting &&
        now - lastScanAt >= 120 &&
        video.readyState >= video.HAVE_CURRENT_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        lastScanAt = now;
        detecting = true;

        const runFrame = async () => {
          try {
            if (nativeDetector) {
              try {
                const results = await nativeDetector.detect(video);
                const firstRaw = results.find((item) => item.rawValue)?.rawValue;
                if (firstRaw) {
                  handleDecoded(firstRaw);
                  return;
                }
              } catch {
                // Fall back to jsQR cleanly on unsupported sources
              }
            }

            if (scanCtx) {
              const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
              const targetW = Math.max(1, Math.round(video.videoWidth * scale));
              const targetH = Math.max(1, Math.round(video.videoHeight * scale));
              if (scanCanvas.width !== targetW || scanCanvas.height !== targetH) {
                scanCanvas.width = targetW;
                scanCanvas.height = targetH;
              }
              scanCtx.drawImage(video, 0, 0, targetW, targetH);
              const imageData = scanCtx.getImageData(0, 0, targetW, targetH);
              const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'attemptBoth',
              });
              if (decoded?.data) {
                handleDecoded(decoded.data);
                return;
              }
            }
          } finally {
            detecting = false;
          }
        };

        void runFrame();
      }

      if (!cancelled) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cameraActive, streamVersion, stopCamera, validateScannedPayload]);

  // Automatically open camera when authenticated on Scan tab with no active validation result
  useEffect(() => {
    if (
      isOpen &&
      staffToken &&
      activeTab === 'scan' &&
      !validation &&
      !cameraActive &&
      !cameraStartingRef.current &&
      !cameraError
    ) {
      void startCamera(facingMode);
    }
  }, [isOpen, staffToken, activeTab, validation, cameraActive, cameraError, facingMode, startCamera]);

  const handleSwitchCamera = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    void startCamera(nextFacing);
  };

  const handleScanNextGuest = () => {
    setValidation(null);
    setConfirmSuccessMsg(null);
    setManualUrlInput('');
    setStaffNote('');
    setCameraError(null);
    void startCamera(facingMode);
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
          event_id: parsed.eventId || validation.guest.event_id || INVITATION_DATA.eventId,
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
      staffTokenRef.current = data.accessToken;
      setStaffToken(data.accessToken);
      setPasscodeInput('');
      setAuthStatus((prev) => ({ ...prev, claimed: true }));
      setActiveTab('scan');
      setValidation(null);
      setConfirmSuccessMsg(null);
      setCameraError(null);
      // Immediately start live camera when entering receptionist check-in session
      void startCamera(facingMode);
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
          event_id: INVITATION_DATA.eventId,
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
        className="relative w-full max-w-[540px] max-h-[94vh] overflow-y-auto rounded-2xl border border-[#f5ebd8]/25 bg-[#302218] p-5 sm:p-6 text-white shadow-2xl"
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
                    ? 'Atur passcode awal resepsionis (min. 4 karakter) untuk membuka kamera check-in.'
                    : 'Masukkan passcode resepsionis untuk langsung membuka kamera pemindai QR Code.'}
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
                ? 'Membuka Kamera...'
                : needsFirstRunSetup
                ? 'Simpan & Buka Kamera Check-In'
                : 'Masuk & Buka Kamera Check-In'}
            </button>
          </form>
        ) : (
          <div>
            {/* Navigation Tabs */}
            <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-black/25 p-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('scan');
                  if (!validation && !cameraActive) {
                    setCameraError(null);
                    void startCamera(facingMode);
                  }
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[13px] font-regular-body cursor-pointer transition-colors ${
                  activeTab === 'scan'
                    ? 'bg-white text-[#302218] font-bold'
                    : 'text-white/80 hover:text-white bg-transparent'
                }`}
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>Kamera Check-In</span>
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
                {/* Live Camera Viewfinder (active automatically when entering session) */}
                {!validation && (
                  <div className="space-y-3">
                    <div className="relative overflow-hidden rounded-2xl border border-[#f5ebd8]/30 bg-black min-h-[290px] sm:min-h-[330px] flex items-center justify-center">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className={`h-[290px] sm:h-[330px] w-full object-cover ${
                          cameraActive ? 'block' : 'hidden'
                        }`}
                      />

                      {cameraActive && (
                        <>
                          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <div className="relative h-48 w-48 rounded-2xl border-2 border-[#f5ebd8]/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
                          </div>
                          <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center">
                            <span className="rounded-full bg-black/70 px-3.5 py-1.5 text-[11px] font-regular-body text-[#f5ebd8] backdrop-blur-sm">
                              {validating
                                ? 'Memvalidasi token QR Code...'
                                : 'Arahkan kamera ke QR Code Kehadiran tamu'}
                            </span>
                          </div>
                        </>
                      )}

                      {cameraStarting && !cameraActive && (
                        <div className="px-6 py-10 text-center">
                          <Camera className="mx-auto mb-2.5 h-8 w-8 text-[#f5ebd8] animate-pulse" aria-hidden="true" />
                          <p className="text-[13px] font-regular-body text-white/90">
                            Mengaktifkan kamera pemindai...
                          </p>
                        </div>
                      )}

                      {!cameraActive && !cameraStarting && (
                        <div className="px-6 py-8 text-center max-w-[360px]">
                          <Camera className="mx-auto mb-2.5 h-8 w-8 text-amber-200" aria-hidden="true" />
                          <p className="text-[13px] font-bold text-white mb-1">
                            Kamera Belum Aktif
                          </p>
                          <p className="text-[12px] text-amber-100/90 leading-relaxed mb-4">
                            {cameraError || 'Tekan tombol di bawah untuk mengaktifkan kamera.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => void startCamera(facingMode)}
                            className="inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#302218] px-5 py-2.5 text-[13px] font-bold cursor-pointer hover:bg-[#f5ebd8] transition-colors border-0"
                          >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            <span>Muat Ulang Kamera</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Camera Utility Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSwitchCamera}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-2 text-[12px] font-regular-body text-white cursor-pointer hover:bg-white/20 transition-colors"
                        >
                          <SwitchCamera className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {facingMode === 'environment' ? 'Kamera Belakang' : 'Kamera Depan'}
                          </span>
                        </button>
                        {cameraActive && (
                          <button
                            type="button"
                            onClick={() => void startCamera(facingMode)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-transparent px-3 py-2 text-[12px] text-white/80 cursor-pointer hover:bg-white/10 transition-colors"
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Refresh</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowManualInput((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-transparent px-3 py-2 text-[12px] text-[#f5ebd8]/85 cursor-pointer hover:bg-white/10 transition-colors"
                      >
                        <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{showManualInput ? 'Tutup Input Manual' : 'Input URL Manual'}</span>
                      </button>
                    </div>

                    {showManualInput && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          stopCamera();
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
                    )}
                  </div>
                )}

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

                        <button
                          type="button"
                          onClick={handleScanNextGuest}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-white/30 bg-white/10 text-white py-2.5 min-h-[42px] text-[12px] font-bold uppercase tracking-wide cursor-pointer hover:bg-white/20 transition-colors"
                        >
                          <Camera className="h-4 w-4" aria-hidden="true" />
                          <span>Scan Tamu Berikutnya</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-start gap-2.5">
                          <ShieldAlert className="h-5 w-5 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
                          <div>
                            <p className="text-[13px] font-bold text-red-100">Validasi QR Gagal</p>
                            <p className="text-[12px] text-red-200/90 mt-0.5">
                              {validation.error || 'Token tidak valid atau sudah diubah.'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleScanNextGuest}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#302218] py-2.5 min-h-[42px] text-[12px] font-bold uppercase tracking-wide cursor-pointer hover:bg-[#f5ebd8] transition-colors border-0"
                        >
                          <Camera className="h-4 w-4" aria-hidden="true" />
                          <span>Scan Ulang dengan Kamera</span>
                        </button>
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
                              stopCamera();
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
