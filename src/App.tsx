import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { INVITATION_DATA, LoveStoryItem, WishEntry } from './data/invitationData';
import { computeNextGuestCount, RsvpAttendance } from './utils/invitationLogic';
import {
  buildCanonicalInvitationUrl,
  formatGuestDisplayName,
  parseInvitationParams,
} from './utils/qrInvitationLogic';
import { CoverSection } from './components/CoverSection';
import { DesktopShowcase } from './components/DesktopShowcase';
import { HeroSeparatorSection } from './components/HeroSeparatorSection';
import { QuoteSection } from './components/QuoteSection';
import {
  GuestQrModal,
  GuestQrSection,
  GuestTokenStatus,
} from './components/GuestQrPass';
import { CoupleProfileSection } from './components/CoupleProfileSection';
import { LoveStorySection } from './components/LoveStorySection';
import { GallerySection } from './components/GallerySection';
import { CountdownRundownSection } from './components/CountdownRundownSection';
import { GiftAndLiveSection } from './components/GiftAndLiveSection';
import { WishesAndFooterSection } from './components/WishesAndFooterSection';
import { BottomNavBar, NavSectionId } from './components/BottomNavBar';
import { MusicControl } from './components/MusicControl';
import { CheckinScannerModal } from './components/CheckinScannerModal';
import {
  GalleryLightbox,
  GiftModal,
  RsvpModal,
  StoryModal,
} from './components/Modals';

const NAV_SECTION_IDS: NavSectionId[] = [
  'coupleProfile',
  'galleries',
  'countdown',
  'maps',
  'wishes',
];

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const parsedParams = useMemo(() => {
    if (typeof window === 'undefined') {
      return parseInvitationParams('');
    }
    return parseInvitationParams(window.location.search);
  }, []);

  const guestDisplayName = useMemo(
    () => formatGuestDisplayName(parsedParams.to),
    [parsedParams.to]
  );

  const canonicalInvitationUrl = useMemo(() => {
    if (typeof window === 'undefined') return 'https://vowsss.com/';
    try {
      return buildCanonicalInvitationUrl(
        window.location.origin,
        window.location.pathname,
        parsedParams.to,
        parsedParams.token
      );
    } catch {
      return window.location.href;
    }
  }, [parsedParams.to, parsedParams.token]);

  const [isOpened, setIsOpened] = useState<boolean>(autostart);
  const [isCoverExiting, setIsCoverExiting] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<NavSectionId>('coupleProfile');
  const [rsvpCount, setRsvpCount] = useState<number>(INVITATION_DATA.initialRsvpCount);
  const [wishes, setWishes] = useState<WishEntry[]>(INVITATION_DATA.initialWishes);
  const [isPlayingMusic, setIsPlayingMusic] = useState<boolean>(false);

  const [isRsvpOpen, setIsRsvpOpen] = useState<boolean>(false);
  const [isGiftOpen, setIsGiftOpen] = useState<boolean>(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState<boolean>(false);
  const [isCheckinOpen, setIsCheckinOpen] = useState<boolean>(parsedParams.openCheckin);
  const [activeStory, setActiveStory] = useState<LoveStoryItem | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [tokenStatus, setTokenStatus] = useState<GuestTokenStatus>({
    loading: Boolean(parsedParams.token),
    hasToken: parsedParams.hasToken,
    isTokenVerified: false,
    alreadyCheckedIn: false,
    checkedInAt: '',
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mainColumnRef = useRef<HTMLElement | null>(null);

  // Verify guest token status safely in background (never blocks rendering)
  useEffect(() => {
    if (!parsedParams.token) return;
    let active = true;
    const qs = new URLSearchParams({
      to: parsedParams.to,
      token: parsedParams.token,
      event_id: parsedParams.eventId || INVITATION_DATA.eventId,
    }).toString();

    fetch(`/api/invitation/guest?${qs}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setTokenStatus({
          loading: false,
          hasToken: Boolean(data.hasToken),
          isTokenVerified: Boolean(data.isTokenVerified),
          alreadyCheckedIn: Boolean(data.alreadyCheckedIn),
          checkedInAt: String(data.checkedInAt || ''),
        });
      })
      .catch(() => {
        if (!active) return;
        setTokenStatus((prev) => ({ ...prev, loading: false }));
      });

    return () => {
      active = false;
    };
  }, [parsedParams.to, parsedParams.token]);

  // Lock body scroll on mobile while cover is closed so content behind doesn't jump
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isMobile = window.innerWidth < 992;
    if (isMobile && !isOpened) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpened]);

  // Track active section in bottom navigation solely as user manually scrolls (never triggers auto-scroll)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const elements = NAV_SECTION_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.id as NavSectionId;
            if (NAV_SECTION_IDS.includes(id)) {
              setActiveSection(id);
            }
          }
        }
      },
      { threshold: 0.25 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [isOpened]);

  const handleOpenInvitation = useCallback(() => {
    if (isOpened || isCoverExiting) return;
    setIsCoverExiting(true);

    // Start background music cleanly on user interaction
    const audio = audioRef.current;
    if (audio) {
      audio
        .play()
        .then(() => setIsPlayingMusic(true))
        .catch(() => setIsPlayingMusic(false));
    }

    // Complete cover exit animation without altering scroll position (no auto-scroll!)
    window.setTimeout(() => {
      setIsOpened(true);
      setIsCoverExiting(false);
    }, 620);
  }, [isOpened, isCoverExiting]);

  const handleToggleMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlayingMusic) {
      audio.pause();
      setIsPlayingMusic(false);
    } else {
      audio
        .play()
        .then(() => setIsPlayingMusic(true))
        .catch(() => setIsPlayingMusic(false));
    }
  }, [isPlayingMusic]);

  const handleNavigateSection = useCallback((id: NavSectionId) => {
    setActiveSection(id);
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleSubmitRsvp = useCallback(
    (payload: {
      name: string;
      phone: string;
      attendance: RsvpAttendance;
      guestCount: number;
    }) => {
      setRsvpCount((prev) =>
        computeNextGuestCount(prev, payload.attendance, payload.guestCount)
      );
    },
    []
  );

  const handleAddWish = useCallback(
    (wish: Omit<WishEntry, 'id' | 'createdAt'>) => {
      const entry: WishEntry = {
        id: `wish-${Date.now()}`,
        ...wish,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setWishes((prev) => [entry, ...prev]);
    },
    []
  );

  return (
    <div className="dj-shell font-light-body">
      <audio ref={audioRef} src={INVITATION_DATA.musicUrl} loop preload="none" />

      {/* Desktop Left Showcase Panel (visible >= 992px) */}
      <DesktopShowcase
        activeSection={activeSection}
        onNavigateSection={handleNavigateSection}
      />

      {/* Mobile Fullscreen Cover Overlay (< 992px until opened) */}
      <CoverSection
        variant="mobile-modal"
        isOpened={isOpened}
        isExiting={isCoverExiting}
        onOpenInvitation={handleOpenInvitation}
        guestName={guestDisplayName}
        hasPersonalGuest={parsedParams.hasPersonalGuest}
        invitationUrl={canonicalInvitationUrl}
        onOpenQrModal={() => setIsQrModalOpen(true)}
      />

      {/* Floating Audio Toggle */}
      <div className={isOpened ? 'block' : 'hidden lg:block'}>
        <MusicControl isPlaying={isPlayingMusic} onToggle={handleToggleMusic} />
      </div>

      {/* Main Scrollable Invitation Column (Full-width on mobile, 540px right column on desktop) */}
      <main
        ref={mainColumnRef}
        className="dj-main-column"
      >
        {/* Desktop Inline Cover at top of scrollable right column */}
        <div className="hidden lg:block">
          <CoverSection
            variant="desktop-inline"
            isOpened={true}
            isExiting={false}
            onOpenInvitation={handleOpenInvitation}
            guestName={guestDisplayName}
            hasPersonalGuest={parsedParams.hasPersonalGuest}
            invitationUrl={canonicalInvitationUrl}
            onOpenQrModal={() => setIsQrModalOpen(true)}
          />
        </div>

        <HeroSeparatorSection />
        <QuoteSection />
        <GuestQrSection
          guestName={guestDisplayName}
          hasPersonalGuest={parsedParams.hasPersonalGuest}
          token={parsedParams.token}
          invitationUrl={canonicalInvitationUrl}
          tokenStatus={tokenStatus}
        />
        <CoupleProfileSection />
        <LoveStorySection onSelectStory={setActiveStory} />
        <GallerySection onSelectPhoto={setLightboxIndex} />
        <CountdownRundownSection
          rsvpCount={rsvpCount}
          onOpenRsvpModal={() => setIsRsvpOpen(true)}
        />
        <GiftAndLiveSection onOpenGiftModal={() => setIsGiftOpen(true)} />
        <WishesAndFooterSection
          wishes={wishes}
          onAddWish={handleAddWish}
          onOpenCheckin={() => setIsCheckinOpen(true)}
        />
      </main>

      {/* Mobile Floating Bottom Navigation Bar */}
      {isOpened && (
        <BottomNavBar
          activeSection={activeSection}
          onNavigate={handleNavigateSection}
          orientation="mobile"
        />
      )}

      {/* Modals */}
      <GuestQrModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        guestName={guestDisplayName}
        hasPersonalGuest={parsedParams.hasPersonalGuest}
        token={parsedParams.token}
        invitationUrl={canonicalInvitationUrl}
        tokenStatus={tokenStatus}
      />
      <CheckinScannerModal
        isOpen={isCheckinOpen}
        onClose={() => setIsCheckinOpen(false)}
      />
      <RsvpModal
        isOpen={isRsvpOpen}
        onClose={() => setIsRsvpOpen(false)}
        onSubmitRsvp={handleSubmitRsvp}
      />
      <GiftModal
        isOpen={isGiftOpen}
        onClose={() => setIsGiftOpen(false)}
      />
      <StoryModal
        story={activeStory}
        onClose={() => setActiveStory(null)}
      />
      <GalleryLightbox
        photoIndex={lightboxIndex}
        photos={INVITATION_DATA.galleryPhotos}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
      />
    </div>
  );
}
