import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Keyboard,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SwitchCamera,
  Trash2,
  Users,
} from 'lucide-react';
import { INVITATION_DATA } from '../data/invitationData';
import {
  buildCanonicalInvitationUrl,
  parseScannedQrPayload,
} from '../utils/qrInvitationLogic';
import { GuestQrModal } from './GuestQrPass';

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
  syncedToSheet?: boolean;
}

interface ValidationState {
  scannedUrl: string;
  valid: boolean;
  alreadyCheckedIn: boolean;
  error?: string;
  guest?: CheckinGuestInfo;
}

interface CheckinPageProps {
  onBackToInvitation: () => void;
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

export const CheckinPage: React.FC<CheckinPageProps> = ({ onBackToInvitation }) => {
  // Keep staff Bearer token strictly in React memory (never localStorage/sessionStorage)
  const [staffToken, setStaffToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    envConfigured: boolean;
    claimed: boolean;
    appsScriptConnected: boolean;
    needsServerConfig: boolean;
    staticApiMissing: boolean;
  }>({
    loading: true,
    envConfigured: false,
    claimed: false,
    appsScriptConnected: false,
    needsServerConfig: false,
    staticApiMissing: false,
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
  const [sheetCount, setSheetCount] = useState<number | null>(null);
  const [appsScriptListUnsupported, setAppsScriptListUnsupported] = useState(false);
  const [appsScriptError, setAppsScriptError] = useState<string | null>(null);
  const [loadingGuests, setLoadingGuests] = useState(false);
  const [syncingGuests, setSyncingGuests] = useState(false);
  const [newGuestName, setNewGuestName] = useState('');
  const [newGuestCategory, setNewGuestCategory] = useState('VIP');
  const [newGuestQuota, setNewGuestQuota] = useState(2);
  const [customTokenInput, setCustomTokenInput] = useState('');
  const [creatingGuest, setCreatingGuest] = useState(false);
  const [deletingToken, setDeletingToken] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [guestNotice, setGuestNotice] = useState<{
    message: string;
    isWarning?: boolean;
    guest?: CheckinGuestInfo;
  } | null>(null);
  const [copiedScriptCode, setCopiedScriptCode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'BELUM_HADIR' | 'HADIR'>('ALL');
  const [previewQrGuest, setPreviewQrGuest] = useState<CheckinGuestInfo | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const cameraStartingRef = useRef(false);
  const staffTokenRef = useRef<string | null>(null);
  const staffPasscodeRef = useRef<string>('');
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
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    let active = true;
    setAuthStatus((prev) => ({ ...prev, loading: true }));
    fetch('/api/checkin/auth-status')
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error('STATIC_API_MISSING');
        }
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setAuthStatus({
          loading: false,
          envConfigured: Boolean(data.envConfigured),
          claimed: Boolean(data.claimed),
          appsScriptConnected: Boolean(data.appsScriptConnected),
          needsServerConfig: Boolean(data.needsServerConfig),
          staticApiMissing: false,
        });
      })
      .catch((err) => {
        if (!active) return;
        setAuthStatus((prev) => ({
          ...prev,
          loading: false,
          staticApiMissing: err instanceof Error && err.message === 'STATIC_API_MISSING',
        }));
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchGuests = useCallback(async (tokenToUse: string) => {
    setLoadingGuests(true);
    setGuestError(null);
    try {
      const activeBase = typeof window !== 'undefined' ? window.location.origin : '';
      const res = await fetch(
        `/api/checkin/guests?event_id=${encodeURIComponent(
          INVITATION_DATA.eventId
        )}&base_url=${encodeURIComponent(activeBase)}`,
        {
          headers: { Authorization: `Bearer ${tokenToUse}` },
        }
      );
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) setStaffToken(null);
        setGuestError(data.error || 'Gagal memuat daftar tamu.');
        return;
      }
      setGuests(Array.isArray(data.guests) ? data.guests : []);
      setGuestSource(data.source || '');
      setSheetCount(typeof data.sheetCount === 'number' ? data.sheetCount : null);
      setAppsScriptListUnsupported(Boolean(data.appsScriptListUnsupported));
      setAppsScriptError(data.appsScriptError || null);
    } catch {
      setGuestError('Tidak dapat terhubung ke server.');
    } finally {
      setLoadingGuests(false);
    }
  }, []);

  useEffect(() => {
    if (staffToken) {
      void fetchGuests(staffToken);
    }
  }, [staffToken, fetchGuests]);

  const validateScannedPayload = useCallback(async (rawText: string) => {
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
  }, []);

  const startCamera = useCallback(
    async (preferredFacing: 'environment' | 'user' = facingMode) => {
      if (cameraStartingRef.current) return;
      cameraStartingRef.current = true;
      setCameraStarting(true);
      setCameraError(null);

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
                // Fall back to jsQR on unsupported sources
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
      staffToken &&
      activeTab === 'scan' &&
      !validation &&
      !cameraActive &&
      !cameraStartingRef.current &&
      !cameraError
    ) {
      void startCamera(facingMode);
    }
  }, [staffToken, activeTab, validation, cameraActive, cameraError, facingMode, startCamera]);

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
          ...(!authStatus.envConfigured && staffPasscodeRef.current
            ? { passcode: staffPasscodeRef.current }
            : {}),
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
      void fetchGuests(staffToken);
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
    const enteredPasscode = passcodeInput.trim();
    const needsSetup = !authStatus.envConfigured && !authStatus.claimed;
    const endpoint = needsSetup ? '/api/checkin/auth/setup' : '/api/checkin/auth/login';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: enteredPasscode }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setAuthError(
          'Backend API check-in belum aktif pada hosting ini. Pastikan Functions (/functions/api) atau server Node berjalan.'
        );
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.accessToken) {
        setAuthError(data.error || 'Gagal memverifikasi passcode.');
        return;
      }
      if (!authStatus.envConfigured && authStatus.appsScriptConnected) {
        staffPasscodeRef.current = enteredPasscode;
      }
      staffTokenRef.current = data.accessToken;
      setStaffToken(data.accessToken);
      setPasscodeInput('');
      setAuthStatus((prev) => ({ ...prev, claimed: true }));
      setActiveTab('scan');
      setValidation(null);
      setConfirmSuccessMsg(null);
      setCameraError(null);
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
    setGuestNotice(null);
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
          customToken: customTokenInput.trim() || undefined,
          baseUrl: `${window.location.origin}/`,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setStaffToken(null);
        return;
      }
      if (!res.ok || !data.ok) {
        setGuestError(data.error || 'Gagal membuat tamu.');
        return;
      }
      setNewGuestName('');
      setCustomTokenInput('');
      if (data.guest) {
        setGuests((prev) => [
          data.guest,
          ...prev.filter((item) => item.token !== data.guest.token),
        ]);
        const savedLocallyOnly =
          authStatus.appsScriptConnected && data.syncedToSheet === false;
        if (savedLocallyOnly && data.appsScriptError) {
          setAppsScriptError(data.appsScriptError);
          setAppsScriptListUnsupported(true);
        }
        setGuestNotice({
          message:
            data.notice ||
            `Tamu ${data.guest.guestName} berhasil disimpan dengan token ${data.guest.token}.`,
          isWarning: savedLocallyOnly,
          guest: data.guest,
        });
      } else {
        await fetchGuests(staffToken);
      }
    } catch {
      setGuestError('Gagal menghubungi server.');
    } finally {
      setCreatingGuest(false);
    }
  };

  const handleDeleteGuest = async (guest: CheckinGuestInfo) => {
    if (!staffToken || deletingToken) return;
    setDeletingToken(guest.token);
    setGuestError(null);
    try {
      const res = await fetch(
        `/api/checkin/guests/${encodeURIComponent(guest.token)}?event_id=${encodeURIComponent(
          guest.event_id || INVITATION_DATA.eventId
        )}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${staffToken}`,
          },
        }
      );
      const data = await res.json();
      if (res.status === 401) {
        setStaffToken(null);
        return;
      }
      if (!res.ok || !data.ok) {
        setGuestError(data.error || 'Gagal menghapus tamu.');
        return;
      }
      setGuests((prev) => prev.filter((item) => item.token !== guest.token));
      setGuestNotice((prev) =>
        prev?.guest?.token === guest.token
          ? null
          : { message: `Tamu ${guest.guestName} (${guest.token}) dihapus dari daftar.` }
      );
    } catch {
      setGuestError('Gagal menghubungi server.');
    } finally {
      setDeletingToken(null);
    }
  };

  const handleSyncGuestsToSheet = async () => {
    if (!staffToken || syncingGuests) return;
    setSyncingGuests(true);
    setGuestError(null);
    setGuestNotice(null);
    try {
      const res = await fetch('/api/checkin/guests/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          event_id: INVITATION_DATA.eventId,
          baseUrl: `${window.location.origin}/`,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setStaffToken(null);
        return;
      }
      if (!res.ok) {
        setGuestError(data.error || 'Gagal menyinkronkan ke Google Sheets.');
        return;
      }
      if (data.syncedCount > 0) {
        setGuestNotice({
          message: `${data.syncedCount} tamu berhasil dikirim ke Google Sheets.${
            data.lastError ? ` Sebagian gagal: ${data.lastError}` : ''
          }`,
        });
      } else if (data.lastError) {
        setGuestError(`Gagal sinkronisasi ke Google Sheets: ${data.lastError}`);
      } else {
        setGuestNotice({ message: 'Semua data tamu lokal sudah sinkron dengan Google Sheets.' });
      }
      await fetchGuests(staffToken);
    } catch {
      setGuestError('Tidak dapat menghubungi server sinkronisasi.');
    } finally {
      setSyncingGuests(false);
    }
  };

  const handleCopyAppsScriptCode = async () => {
    if (!staffToken) return;
    setGuestError(null);
    try {
      const res = await fetch('/api/checkin/apps-script-code', {
        headers: { Authorization: `Bearer ${staffToken}` },
      });
      const data = await res.json();
      if (!res.ok || !data.code) {
        setGuestError(data.error || 'Gagal mengambil kode Code.gs.');
        return;
      }
      await navigator.clipboard.writeText(data.code);
      setCopiedScriptCode(true);
      window.setTimeout(() => setCopiedScriptCode(false), 2500);
    } catch {
      setGuestError('Tidak dapat menyalin kode Code.gs ke clipboard.');
    }
  };

  const buildGuestShareUrl = (guest: CheckinGuestInfo): string => {
    if (typeof window !== 'undefined') {
      try {
        return buildCanonicalInvitationUrl(
          window.location.origin,
          '/',
          guest.guestName,
          guest.token
        );
      } catch {
        return `${window.location.origin}/?to=${encodeURIComponent(
          guest.guestName
        )}&token=${encodeURIComponent(guest.token)}`;
      }
    }
    return guest.invitationUrl || '';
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

  const handleLeavePage = () => {
    stopCamera();
    onBackToInvitation();
  };

  const needsFirstRunSetup = !authStatus.envConfigured && !authStatus.claimed;
  const totalGuestsCount = guests.length;
  const checkedInCount = guests.filter((g) => g.status === 'HADIR').length;
  const pendingCount = Math.max(0, totalGuestsCount - checkedInCount);
  const recentCheckedIn = guests.filter((g) => g.status === 'HADIR').slice(0, 6);
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredGuests = guests.filter((g) => {
    if (statusFilter !== 'ALL' && g.status !== statusFilter) return false;
    if (!normalizedSearch) return true;
    return (
      g.guestName.toLowerCase().includes(normalizedSearch) ||
      g.token.toLowerCase().includes(normalizedSearch) ||
      g.category.toLowerCase().includes(normalizedSearch)
    );
  });

  return (
    <div className="min-h-[100dvh] w-full bg-[#302218] text-white flex flex-col">
      {/* Compact Sticky Top Page Header */}
      <header className="sticky top-0 z-30 border-b border-[#f5ebd8]/15 bg-[#241911]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={handleLeavePage}
            className="inline-flex items-center gap-2 min-h-[44px] px-2 -ml-2 text-[13px] font-regular-body text-[#f5ebd8] hover:text-white transition-colors bg-transparent border-0 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Kembali ke Undangan</span>
          </button>

          <h1 className="hidden md:block font-seasons text-[1.35rem] font-normal text-white truncate">
            Check-In Kehadiran Tamu
          </h1>

          {staffToken ? (
            <nav
              aria-label="Navigasi check-in"
              className="flex items-center gap-1 rounded-lg bg-black/35 p-1 shrink-0"
            >
              <button
                type="button"
                onClick={() => {
                  setActiveTab('scan');
                  if (!validation && !cameraActive) {
                    setCameraError(null);
                    void startCamera(facingMode);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 min-h-[36px] text-[12px] font-regular-body whitespace-nowrap shrink-0 cursor-pointer border-0 transition-colors ${
                  activeTab === 'scan'
                    ? 'bg-white text-[#302218] font-bold'
                    : 'bg-transparent text-white/80 hover:text-white'
                }`}
              >
                <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Kamera</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setActiveTab('guests');
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 min-h-[36px] text-[12px] font-regular-body whitespace-nowrap shrink-0 cursor-pointer border-0 transition-colors ${
                  activeTab === 'guests'
                    ? 'bg-white text-[#302218] font-bold'
                    : 'bg-transparent text-white/80 hover:text-white'
                }`}
              >
                <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Daftar Tamu</span>
              </button>
            </nav>
          ) : (
            <span className="text-[12px] font-light-body text-[#f5ebd8]/75 whitespace-nowrap shrink-0">
              {INVITATION_DATA.coupleTitle}
            </span>
          )}
        </div>
      </header>

      {/* Page Body */}
      <main className="flex-1 w-full">
        {authStatus.loading ? (
          <div className="flex min-h-[calc(100dvh-56px)] items-center justify-center px-4">
            <p className="text-[14px] font-light-body text-[#f5ebd8]/80">
              Memeriksa sesi petugas check-in...
            </p>
          </div>
        ) : !staffToken ? (
          <div className="flex min-h-[calc(100dvh-56px)] items-center justify-center px-4 py-10">
            <section
              aria-labelledby="checkin-login-title"
              className="w-full max-w-[460px] rounded-2xl border border-[#f5ebd8]/20 bg-[#241911] p-6 sm:p-8 shadow-2xl"
            >
              <p className="text-[12px] font-light-body text-[#f5ebd8]/75 mb-1">
                Resepsionis {INVITATION_DATA.coupleTitle} · {INVITATION_DATA.fullDateLabel}
              </p>
              <h2
                id="checkin-login-title"
                className="font-seasons text-[2rem] leading-tight text-white mb-2"
              >
                Check-In Kehadiran Tamu
              </h2>
              <p className="text-[13px] font-light-body text-white/75 leading-relaxed mb-6">
                {authStatus.appsScriptConnected
                  ? 'Terhubung langsung ke Google Sheets & Google Apps Script.'
                  : authStatus.needsServerConfig
                  ? 'Server API aktif. Lengkapi Environment Variables di dashboard hosting untuk menghubungkan Google Sheets & passcode petugas.'
                  : authStatus.staticApiMissing
                  ? 'Endpoint API backend belum aktif pada domain ini.'
                  : 'Mode preview database lokal (siap dihubungkan ke Google Apps Script URL).'}
              </p>

              {authStatus.needsServerConfig || authStatus.staticApiMissing ? (
                <div className="space-y-4 rounded-xl border border-amber-300/30 bg-amber-950/35 p-4 text-[13px] text-amber-100 leading-relaxed">
                  <p className="font-bold text-white m-0">
                    {authStatus.staticApiMissing
                      ? 'Backend API (/api/checkin) belum aktif'
                      : 'Environment Variables belum diatur'}
                  </p>
                  <p className="m-0 text-amber-100/90">
                    Untuk menggunakan Petugas Check-In di Cloudflare Workers &amp; Pages, tambahkan variabel berikut pada{' '}
                    <span className="font-semibold text-white">Settings &rarr; Variables and secrets</span> lalu deploy ulang:
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-[12px] text-[#f5ebd8] m-0">
                    <li>
                      <code className="text-white">CHECKIN_STAFF_PASSCODE</code> — passcode masuk petugas resepsionis
                    </li>
                    <li>
                      <code className="text-white">GOOGLE_APPS_SCRIPT_URL</code> — URL Web App Google Apps Script Anda
                    </li>
                    <li>
                      <code className="text-white">EVENT_ID</code> — isi <code className="text-white">EVENT001</code>
                    </li>
                    <li>
                      <code className="text-white">APPS_SCRIPT_SECRET</code> — opsional (jika diatur di Apps Script)
                    </li>
                  </ul>
                </div>
              ) : (
                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  <div className="flex items-start gap-2.5 text-white/90">
                    <KeyRound className="h-5 w-5 text-[#f5ebd8] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <h3 className="text-[14px] font-bold text-white m-0">
                        {needsFirstRunSetup ? 'Buat Passcode Petugas' : 'Masuk Petugas Check-In'}
                      </h3>
                      <p className="text-[12px] font-light-body text-white/70 mt-0.5 mb-0">
                        {needsFirstRunSetup
                          ? 'Atur passcode awal resepsionis (min. 4 karakter) untuk membuka kamera pemindai.'
                          : 'Masukkan passcode resepsionis untuk langsung membuka halaman kamera check-in.'}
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
                      className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-[15px] text-white placeholder:text-white/45 focus:outline-none focus:border-[#f5ebd8]"
                    />
                  </div>

                  {authError && (
                    <p role="alert" className="text-[13px] text-amber-200 m-0">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full rounded-full bg-white text-[#302218] py-3 px-6 min-h-[48px] text-[14px] font-bold tracking-wide cursor-pointer hover:bg-[#f5ebd8] transition-colors border-0 whitespace-nowrap"
                  >
                    {authSubmitting
                      ? 'Membuka Kamera...'
                      : needsFirstRunSetup
                      ? 'Simpan & Buka Kamera Check-In'
                      : 'Masuk & Buka Kamera Check-In'}
                  </button>
                </form>
              )}
            </section>
          </div>
        ) : activeTab === 'scan' ? (
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-5 sm:py-8">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-seasons text-[1.85rem] sm:text-[2.2rem] leading-tight text-white m-0">
                  Kamera Pemindai QR Tamu
                </h2>
                <p className="text-[13px] font-light-body text-[#f5ebd8]/75 mt-1 mb-0">
                  {authStatus.appsScriptConnected
                    ? 'Validasi real-time ke Google Sheets & Google Apps Script'
                    : 'Mode database lokal · siap disinkronkan ke Google Sheets'}
                </p>
              </div>
              <span className="text-[12px] font-light-body text-[#f5ebd8]/75 tabular-nums">
                Acara {INVITATION_DATA.eventId} · {INVITATION_DATA.shortDate}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Primary Column: Live Camera Viewfinder OR Validation Result Card */}
              <div className="lg:col-span-7 space-y-4">
                {!validation ? (
                  <>
                    <div className="relative overflow-hidden rounded-2xl border border-[#f5ebd8]/25 bg-black min-h-[340px] sm:min-h-[420px] lg:min-h-[480px] flex items-center justify-center shadow-xl">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className={`h-[340px] sm:h-[420px] lg:h-[480px] w-full object-cover ${
                          cameraActive ? 'block' : 'hidden'
                        }`}
                      />

                      {cameraActive && (
                        <>
                          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <div className="relative h-56 w-56 sm:h-64 sm:w-64 rounded-2xl border-2 border-[#f5ebd8]/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.48)]" />
                          </div>
                          <div className="pointer-events-none absolute bottom-4 inset-x-4 flex justify-center">
                            <span className="rounded-lg bg-black/75 px-4 py-2 text-[12px] font-regular-body text-[#f5ebd8] backdrop-blur-sm">
                              {validating
                                ? 'Memvalidasi token QR Code...'
                                : 'Arahkan kamera ke QR Code Kehadiran tamu'}
                            </span>
                          </div>
                        </>
                      )}

                      {cameraStarting && !cameraActive && (
                        <div className="px-6 py-12 text-center">
                          <Camera className="mx-auto mb-3 h-9 w-9 text-[#f5ebd8] animate-pulse" aria-hidden="true" />
                          <p className="text-[14px] font-regular-body text-white/90">
                            Mengaktifkan kamera pemindai...
                          </p>
                        </div>
                      )}

                      {!cameraActive && !cameraStarting && (
                        <div className="px-6 py-10 text-center max-w-[380px]">
                          <Camera className="mx-auto mb-3 h-9 w-9 text-amber-200" aria-hidden="true" />
                          <p className="text-[15px] font-bold text-white mb-1.5">
                            Kamera Belum Aktif
                          </p>
                          <p className="text-[13px] text-amber-100/90 leading-relaxed mb-5">
                            {cameraError || 'Tekan tombol di bawah untuk mengaktifkan kamera.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => void startCamera(facingMode)}
                            className="inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#302218] px-6 py-2.5 min-h-[44px] text-[13px] font-bold cursor-pointer hover:bg-[#f5ebd8] transition-colors border-0 whitespace-nowrap"
                          >
                            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Muat Ulang Kamera</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Thumb-Friendly Camera Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSwitchCamera}
                          className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#241911] px-4 py-2.5 min-h-[44px] text-[13px] font-regular-body text-white cursor-pointer hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
                        >
                          <SwitchCamera className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            {facingMode === 'environment' ? 'Kamera Belakang' : 'Kamera Depan'}
                          </span>
                        </button>
                        {cameraActive && (
                          <button
                            type="button"
                            onClick={() => void startCamera(facingMode)}
                            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-transparent px-4 py-2.5 min-h-[44px] text-[13px] text-white/85 cursor-pointer hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                          >
                            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Refresh</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowManualInput((v) => !v)}
                        className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-transparent px-4 py-2.5 min-h-[44px] text-[13px] text-[#f5ebd8]/90 cursor-pointer hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Keyboard className="h-4 w-4 shrink-0" aria-hidden="true" />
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
                          className="flex-1 min-w-0 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/45 focus:outline-none focus:border-white"
                        />
                        <button
                          type="submit"
                          disabled={validating || !manualUrlInput.trim()}
                          className="rounded-xl bg-[#f5ebd8] px-5 py-2.5 min-h-[44px] text-[13px] font-bold text-[#302218] cursor-pointer hover:bg-white transition-colors shrink-0 border-0 disabled:opacity-50"
                        >
                          {validating ? '...' : 'Cek'}
                        </button>
                      </form>
                    )}
                  </>
                ) : (
                  <div
                    className={`rounded-2xl border p-6 shadow-xl ${
                      validation.valid && !validation.alreadyCheckedIn
                        ? 'border-emerald-300/40 bg-emerald-950/35'
                        : validation.valid && validation.alreadyCheckedIn
                        ? 'border-amber-300/40 bg-amber-950/35'
                        : 'border-red-300/40 bg-red-950/35'
                    }`}
                  >
                    {validation.valid && validation.guest ? (
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[12px] font-regular-body text-white/75 m-0">
                              {validation.alreadyCheckedIn
                                ? 'Status: Sudah Check-In'
                                : 'Identitas Tamu Terverifikasi'}
                            </p>
                            <h3 className="font-seasons text-[2rem] text-white leading-tight mt-1 mb-0">
                              {validation.guest.guestName}
                            </h3>
                          </div>
                          {validation.alreadyCheckedIn ? (
                            <CheckCircle2 className="h-7 w-7 text-amber-300 shrink-0" aria-hidden="true" />
                          ) : (
                            <ShieldCheck className="h-7 w-7 text-emerald-300 shrink-0" aria-hidden="true" />
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-y border-white/15 py-4 text-[13px] text-white/90">
                          <div>
                            <span className="block text-[11px] text-white/60">Kategori &amp; Kuota</span>
                            <span className="font-bold tabular-nums">
                              {validation.guest.category} · {validation.guest.quota} Orang
                            </span>
                          </div>
                          <div>
                            <span className="block text-[11px] text-white/60">Token &amp; Status</span>
                            <span className="font-bold tabular-nums">
                              {validation.guest.token} ·{' '}
                              {validation.alreadyCheckedIn
                                ? `HADIR (${validation.guest.checkedInAt})`
                                : 'BELUM HADIR'}
                            </span>
                          </div>
                        </div>

                        {confirmSuccessMsg && (
                          <p role="status" className="text-[13px] font-bold text-emerald-200 m-0">
                            {confirmSuccessMsg}
                          </p>
                        )}

                        {validation.error && (
                          <p role="alert" className="text-[13px] text-amber-200 m-0">
                            {validation.error}
                          </p>
                        )}

                        {!validation.alreadyCheckedIn ? (
                          <div className="space-y-3">
                            <input
                              type="text"
                              value={staffNote}
                              onChange={(e) => setStaffNote(e.target.value)}
                              placeholder="Catatan petugas (opsional, misal: hadir 2 orang)"
                              className="w-full rounded-xl border border-white/20 bg-black/25 px-4 py-3 text-[13px] text-white placeholder:text-white/45 focus:outline-none focus:border-white"
                            />
                            <button
                              type="button"
                              onClick={handleConfirmCheckin}
                              disabled={confirming}
                              className="w-full rounded-full bg-white text-[#302218] py-3 px-6 min-h-[48px] text-[14px] font-bold tracking-wide cursor-pointer hover:bg-[#f5ebd8] transition-colors border-0 disabled:opacity-60"
                            >
                              {confirming ? 'Menyimpan Waktu Hadir...' : 'Konfirmasi Check-In'}
                            </button>
                          </div>
                        ) : (
                          <p className="rounded-xl bg-black/30 px-4 py-3 text-[13px] text-amber-100 m-0">
                            Satu token hanya berlaku untuk satu kali check-in. Tamu ini sudah tercatat hadir pada{' '}
                            <strong>{validation.guest.checkedInAt}</strong>.
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={handleScanNextGuest}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-white/30 bg-white/10 text-white py-3 px-6 min-h-[46px] text-[13px] font-bold tracking-wide cursor-pointer hover:bg-white/20 transition-colors"
                        >
                          <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Scan Tamu Berikutnya</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="flex items-start gap-3">
                          <ShieldAlert className="h-6 w-6 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
                          <div>
                            <p className="text-[15px] font-bold text-red-100 m-0">
                              Validasi QR Gagal
                            </p>
                            <p className="text-[13px] text-red-200/90 mt-1 mb-0">
                              {validation.error || 'Token tidak valid atau sudah diubah.'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleScanNextGuest}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#302218] py-3 px-6 min-h-[46px] text-[13px] font-bold tracking-wide cursor-pointer hover:bg-[#f5ebd8] transition-colors border-0"
                        >
                          <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Scan Ulang dengan Kamera</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Secondary Column: Attendance Overview & Recent Activity */}
              <aside className="lg:col-span-5 rounded-2xl border border-[#f5ebd8]/15 bg-[#241911] p-5 sm:p-6 space-y-5">
                <div>
                  <h3 className="font-seasons text-[1.45rem] text-white m-0">
                    Ringkasan Kehadiran
                  </h3>
                  <p className="text-[12px] font-light-body text-white/65 mt-0.5 mb-0">
                    {guestSource === 'google_sheets' ? 'Data Google Sheets' : 'Database Acara'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 border-y border-white/10 py-4 text-center tabular-nums">
                  <div>
                    <span className="block font-seasons text-[1.9rem] leading-none text-white">
                      {checkedInCount}
                    </span>
                    <span className="mt-1 block text-[11px] text-emerald-200">Hadir</span>
                  </div>
                  <div>
                    <span className="block font-seasons text-[1.9rem] leading-none text-white">
                      {pendingCount}
                    </span>
                    <span className="mt-1 block text-[11px] text-[#f5ebd8]/75">Belum Hadir</span>
                  </div>
                  <div>
                    <span className="block font-seasons text-[1.9rem] leading-none text-white">
                      {totalGuestsCount}
                    </span>
                    <span className="mt-1 block text-[11px] text-white/70">Total Tamu</span>
                  </div>
                </div>

                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <h4 className="text-[13px] font-bold text-[#f5ebd8] m-0">
                      Tamu Baru Check-In
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        stopCamera();
                        setActiveTab('guests');
                      }}
                      className="text-[12px] text-[#f5ebd8] hover:underline bg-transparent border-0 cursor-pointer p-0"
                    >
                      Lihat Semua
                    </button>
                  </div>

                  {recentCheckedIn.length === 0 ? (
                    <p className="text-[12px] font-light-body text-white/60 m-0 py-3">
                      Belum ada tamu yang tercatat hadir pada sesi ini.
                    </p>
                  ) : (
                    <ul className="list-none p-0 m-0 divide-y divide-white/10 max-h-[240px] overflow-y-auto no-scrollbar">
                      {recentCheckedIn.map((item) => (
                        <li key={item.token} className="py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[13px] font-bold text-white truncate m-0">
                              {item.guestName}
                            </p>
                            <p className="text-[11px] text-white/65 truncate m-0 tabular-nums">
                              {item.category} · {item.quota} org
                            </p>
                          </div>
                          <span className="text-[11px] text-emerald-200 whitespace-nowrap shrink-0 tabular-nums">
                            {item.checkedInAt || 'HADIR'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </aside>
            </div>
          </div>
        ) : (
          /* Daftar Tamu & Link Tab */
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-5 sm:py-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-seasons text-[1.85rem] sm:text-[2.2rem] leading-tight text-white m-0">
                  Daftar Tamu &amp; Token Undangan
                </h2>
                <p className="text-[13px] font-light-body text-[#f5ebd8]/75 mt-1 mb-0">
                  Sumber: {guestSource === 'google_sheets' ? 'Google Sheets' : 'Mirror Database Lokal'} · {guests.length} tamu
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {authStatus.appsScriptConnected &&
                  (appsScriptListUnsupported || guests.some((g) => g.syncedToSheet === false)) && (
                    <button
                      type="button"
                      onClick={() => void handleSyncGuestsToSheet()}
                      disabled={syncingGuests}
                      className="inline-flex items-center gap-2 rounded-full bg-[#f5ebd8] px-4 py-2 min-h-[44px] text-[13px] font-bold text-[#302218] hover:bg-white transition-colors cursor-pointer border-0 disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${syncingGuests ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{syncingGuests ? 'Menyinkronkan...' : 'Sinkronkan ke Sheet'}</span>
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => staffToken && fetchGuests(staffToken)}
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#241911] px-4 py-2 min-h-[44px] text-[13px] text-[#f5ebd8] hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingGuests ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Refresh Daftar</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Create Guest & Generate Token Form */}
              <form
                onSubmit={handleCreateGuest}
                className="lg:col-span-5 rounded-2xl border border-[#f5ebd8]/20 bg-[#241911] p-5 sm:p-6 space-y-4"
              >
                <h3 className="font-seasons text-[1.45rem] text-white m-0">
                  Tambah Tamu Baru
                </h3>
                <p className="text-[12px] font-light-body text-white/70 m-0 leading-relaxed">
                  Sistem membuat token unik otomatis agar satu link hanya berlaku untuk satu kali check-in.
                </p>
                {typeof window !== 'undefined' && (
                  <p className="text-[11px] font-light-body text-[#f5ebd8]/75 m-0 truncate">
                    Domain aktif: <span className="text-white">{window.location.origin}</span>
                  </p>
                )}

                <div className="space-y-3">
                  <div>
                    <label htmlFor="new-guest-name" className="block text-[12px] text-white/80 mb-1">
                      Nama Tamu
                    </label>
                    <input
                      id="new-guest-name"
                      type="text"
                      value={newGuestName}
                      onChange={(e) => setNewGuestName(e.target.value)}
                      placeholder="Contoh: Hadi"
                      className="w-full rounded-xl border border-white/20 bg-black/25 px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/45 focus:outline-none focus:border-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="new-guest-category" className="block text-[12px] text-white/80 mb-1">
                        Kategori
                      </label>
                      <select
                        id="new-guest-category"
                        value={newGuestCategory}
                        onChange={(e) => setNewGuestCategory(e.target.value)}
                        className="w-full rounded-xl border border-white/20 bg-[#3d2c20] px-3 py-2.5 text-[13px] text-white"
                      >
                        <option value="VIP">VIP</option>
                        <option value="Keluarga">Keluarga</option>
                        <option value="Teman Kuliah">Teman Kuliah</option>
                        <option value="Rekan Kerja">Rekan Kerja</option>
                        <option value="Tamu Undangan">Reguler</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="new-guest-quota" className="block text-[12px] text-white/80 mb-1">
                        Kuota
                      </label>
                      <select
                        id="new-guest-quota"
                        value={newGuestQuota}
                        onChange={(e) => setNewGuestQuota(Number(e.target.value))}
                        className="w-full rounded-xl border border-white/20 bg-[#3d2c20] px-3 py-2.5 text-[13px] text-white"
                      >
                        {[1, 2, 3, 4, 5, 6, 8, 10].map((q) => (
                          <option key={q} value={q}>
                            {q} Orang
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="new-guest-token" className="block text-[12px] text-white/80 mb-1">
                      Token Undangan (opsional)
                    </label>
                    <input
                      id="new-guest-token"
                      type="text"
                      value={customTokenInput}
                      onChange={(e) => setCustomTokenInput(e.target.value)}
                      placeholder="Kosongkan untuk acak (VWS-...)"
                      className="w-full rounded-xl border border-white/20 bg-black/25 px-3.5 py-2.5 text-[13px] text-white placeholder:text-white/45 focus:outline-none focus:border-white"
                    />
                    <p className="mt-1 mb-0 text-[11px] font-light-body text-white/55">
                      Isi jika ingin mendaftarkan token yang sudah tercatat di Google Sheets.
                    </p>
                  </div>
                </div>

                {guestError && (
                  <p role="alert" className="text-[12px] text-amber-200 m-0">
                    {guestError}
                  </p>
                )}

                {guestNotice && (
                  <div
                    role="status"
                    className={`rounded-xl border p-3 text-[12px] space-y-2 ${
                      guestNotice.isWarning
                        ? 'border-amber-300/40 bg-amber-950/40 text-amber-100'
                        : 'border-emerald-300/35 bg-emerald-950/40 text-emerald-100'
                    }`}
                  >
                    <p className="m-0 leading-relaxed">{guestNotice.message}</p>
                    {guestNotice.guest && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            guestNotice.guest &&
                            copyGuestLink(
                              guestNotice.guest.token,
                              buildGuestShareUrl(guestNotice.guest)
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#302218] px-3.5 py-1.5 min-h-[36px] text-[12px] font-bold border-0 cursor-pointer hover:bg-[#f5ebd8] transition-colors whitespace-nowrap"
                        >
                          {copiedToken === guestNotice.guest.token ? (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {copiedToken === guestNotice.guest.token ? 'Tersalin' : 'Salin Link'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => guestNotice.guest && setPreviewQrGuest(guestNotice.guest)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-current/40 bg-transparent px-3.5 py-1.5 min-h-[36px] text-[12px] font-bold cursor-pointer hover:bg-white/10 transition-colors whitespace-nowrap text-inherit"
                        >
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Lihat QR Code</span>
                        </button>
                        <a
                          href={buildGuestShareUrl(guestNotice.guest)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full border border-current/40 bg-transparent px-3.5 py-1.5 min-h-[36px] text-[12px] font-bold hover:bg-white/10 transition-colors whitespace-nowrap no-underline text-inherit"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Buka Link</span>
                        </a>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={creatingGuest || !newGuestName.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#302218] px-5 py-3 min-h-[44px] text-[13px] font-bold cursor-pointer hover:bg-[#f5ebd8] transition-colors border-0 disabled:opacity-50 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{creatingGuest ? 'Membuat Token...' : 'Buat Link & Token Undangan'}</span>
                </button>
              </form>

              {/* Guest Table */}
              <div className="lg:col-span-7 rounded-2xl border border-[#f5ebd8]/20 bg-[#241911] p-5 sm:p-6 space-y-4">
                {appsScriptListUnsupported && (
                  <div className="rounded-xl border border-amber-300/30 bg-amber-950/30 px-4 py-3 text-[12px] text-[#f5ebd8]/90 space-y-2 leading-relaxed">
                    <p className="m-0 font-bold text-amber-200">
                      Data belum bisa ditulis/dibaca langsung dari Google Sheets:
                    </p>
                    <p className="m-0 text-white/90">
                      {appsScriptError ||
                        'Action "list" / "create" belum tersedia di Google Apps Script Web App Anda.'}
                    </p>
                    <p className="m-0 text-white/70">
                      Buka Google Spreadsheet Anda → <strong className="text-white/90">Extensions → Apps Script</strong>, ganti isinya dengan script terbaru, lalu pilih <strong className="text-white/90">Deploy → Manage deployments → Edit → New version → Anyone</strong>. Setelah itu klik <strong className="text-white/90">Sinkronkan ke Sheet</strong>.
                    </p>
                    <div className="pt-0.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyAppsScriptCode()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 text-[#302218] px-3.5 py-1.5 min-h-[36px] text-[12px] font-bold border-0 cursor-pointer hover:bg-white transition-colors whitespace-nowrap"
                      >
                        {copiedScriptCode ? (
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {copiedScriptCode ? 'Kode Code.gs Tersalin' : 'Salin Kode Code.gs'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {!appsScriptListUnsupported &&
                  guestSource === 'google_sheets' &&
                  sheetCount === 0 && (
                    <p className="rounded-xl border border-[#f5ebd8]/20 bg-black/25 px-3.5 py-2.5 text-[12px] text-[#f5ebd8]/85 m-0 leading-relaxed">
                      Terhubung ke Google Sheets (<strong className="text-white">DaftarTamu</strong>), saat ini masih 0 baris di Spreadsheet. Gunakan form <strong className="text-white">Tambah Tamu Baru</strong> untuk langsung menulis baris tamu ke Google Sheets.
                    </p>
                  )}

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="relative flex-1 min-w-0">
                    <Search
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/45"
                      aria-hidden="true"
                    />
                    <label htmlFor="guest-search-input" className="sr-only">
                      Cari nama atau token tamu
                    </label>
                    <input
                      id="guest-search-input"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama atau token tamu..."
                      className="w-full rounded-xl border border-white/20 bg-black/25 pl-10 pr-3.5 py-2.5 min-h-[44px] text-[13px] text-white placeholder:text-white/45 focus:outline-none focus:border-white"
                    />
                  </div>

                  <div
                    role="group"
                    aria-label="Filter status kehadiran"
                    className="flex items-center gap-1 rounded-xl bg-black/30 p-1 shrink-0"
                  >
                    {(
                      [
                        { key: 'ALL', label: `Semua (${totalGuestsCount})` },
                        { key: 'BELUM_HADIR', label: `Belum (${pendingCount})` },
                        { key: 'HADIR', label: `Hadir (${checkedInCount})` },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setStatusFilter(opt.key)}
                        className={`rounded-lg px-3 py-1.5 min-h-[36px] text-[12px] tabular-nums whitespace-nowrap border-0 cursor-pointer transition-colors ${
                          statusFilter === opt.key
                            ? 'bg-white text-[#302218] font-bold'
                            : 'bg-transparent text-white/75 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredGuests.length === 0 ? (
                  <p className="text-[13px] text-white/70 text-center py-8 m-0">
                    {loadingGuests
                      ? 'Memuat daftar tamu...'
                      : guests.length === 0
                      ? 'Belum ada tamu terdaftar.'
                      : 'Tidak ada tamu yang cocok dengan pencarian atau filter.'}
                  </p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {filteredGuests.map((g) => {
                      const shareUrl = buildGuestShareUrl(g);
                      const isCopied = copiedToken === g.token;
                      const isDeleting = deletingToken === g.token;
                      return (
                        <div
                          key={g.token}
                          className="py-4 first:pt-0 last:pb-0 flex flex-col gap-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span className="font-bold text-[15px] text-white truncate">
                                  {g.guestName}
                                </span>
                                <span
                                  className={`text-[11px] font-bold whitespace-nowrap ${
                                    g.status === 'HADIR' ? 'text-emerald-300' : 'text-[#f5ebd8]/75'
                                  }`}
                                >
                                  {g.status === 'HADIR' ? 'HADIR' : 'BELUM HADIR'}
                                </span>
                              </div>
                              <p className="text-[12px] text-white/65 truncate mt-0.5 mb-0 tabular-nums">
                                Token: {g.token} · {g.category} · {g.quota} org
                                {g.syncedToSheet === false ? ' · Lokal' : ''}
                                {g.checkedInAt ? ` · ${g.checkedInAt}` : ''}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => copyGuestLink(g.token, shareUrl)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#302218] px-3.5 py-2 min-h-[44px] text-[12px] font-bold cursor-pointer border-0 hover:bg-[#f5ebd8] transition-colors whitespace-nowrap shrink-0"
                              >
                                {isCopied ? (
                                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                )}
                                <span>{isCopied ? 'Tersalin' : 'Salin Link'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setPreviewQrGuest(g)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-transparent px-3.5 py-2 min-h-[44px] text-[12px] text-[#f5ebd8] cursor-pointer hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
                              >
                                <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>QR Code</span>
                              </button>
                              <a
                                href={shareUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-transparent px-3.5 py-2 min-h-[44px] text-[12px] text-[#f5ebd8] hover:bg-white/15 transition-colors whitespace-nowrap shrink-0 no-underline"
                              >
                                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>Buka</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab('scan');
                                  setManualUrlInput(shareUrl);
                                  stopCamera();
                                  void validateScannedPayload(shareUrl);
                                }}
                                className="rounded-full border border-white/25 bg-transparent px-3.5 py-2 min-h-[44px] text-[12px] text-white cursor-pointer hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
                              >
                                Uji Scan
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteGuest(g)}
                                disabled={isDeleting}
                                aria-label={`Hapus ${g.guestName}`}
                                title={`Hapus ${g.guestName}`}
                                className="inline-flex items-center justify-center rounded-full border border-white/15 bg-transparent px-3 py-2 min-h-[44px] min-w-[44px] text-white/70 cursor-pointer hover:border-red-300/40 hover:bg-red-950/40 hover:text-red-200 transition-colors disabled:opacity-50 shrink-0"
                              >
                                <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {previewQrGuest && (
        <GuestQrModal
          isOpen={Boolean(previewQrGuest)}
          onClose={() => setPreviewQrGuest(null)}
          guestName={previewQrGuest.guestName}
          hasPersonalGuest
          token={previewQrGuest.token}
          invitationUrl={buildGuestShareUrl(previewQrGuest)}
          tokenStatus={{
            loading: false,
            hasToken: true,
            isTokenVerified: previewQrGuest.syncedToSheet !== false,
            alreadyCheckedIn: previewQrGuest.status === 'HADIR',
            checkedInAt: previewQrGuest.checkedInAt || '',
          }}
        />
      )}
    </div>
  );
};
