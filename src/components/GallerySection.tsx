import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, Pause, Maximize2 } from 'lucide-react';
import { INVITATION_DATA } from '../data/invitationData';
import { Reveal } from './Reveal';

interface GallerySectionProps {
  onSelectPhoto: (index: number) => void;
}

export const GallerySection: React.FC<GallerySectionProps> = ({ onSelectPhoto }) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPlayingShowcase, setIsPlayingShowcase] = useState(false);
  const photos = INVITATION_DATA.galleryPhotos;

  useEffect(() => {
    if (photos.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % photos.length);
    }, isPlayingShowcase ? 2600 : 5000);
    return () => window.clearInterval(timer);
  }, [photos.length, isPlayingShowcase]);

  const prevSlide = () => setActiveSlide((prev) => (prev - 1 + photos.length) % photos.length);
  const nextSlide = () => setActiveSlide((prev) => (prev + 1) % photos.length);

  return (
    <section
      id="galleries"
      className="relative w-full bg-[#302218] overflow-x-clip"
    >
      {/* Torn parchment masked gallery slider */}
      <div className="galleriSection relative w-full dj-paperize-surface py-12 px-6">
        <div className="relative mx-auto w-full max-w-[460px]">
          <div className="relative h-[50vh] min-h-[340px] max-h-[460px] w-full dj-paper-mask-5 overflow-hidden bg-[#241810]">
            {photos.map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                aria-label={`Open gallery photo ${idx + 1} of ${photos.length}`}
                onClick={() => onSelectPhoto(idx)}
                className={`absolute inset-0 h-full w-full cursor-pointer border-0 p-0 bg-transparent transition-opacity duration-700 ${
                  idx === activeSlide ? 'opacity-100 z-[2]' : 'opacity-0 z-[1] pointer-events-none'
                }`}
              >
                <img
                  src={src}
                  alt={`Gallery moment ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center"
                />
              </button>
            ))}

            {/* Slide prev / next + expand affordances */}
            <button
              type="button"
              aria-label="Previous gallery photo"
              onClick={prevSlide}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/70 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next gallery photo"
              onClick={nextSlide}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/70 transition-colors cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Expand current gallery photo"
              onClick={() => onSelectPhoto(activeSlide)}
              className="absolute right-3 bottom-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 transition-colors cursor-pointer"
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Subtle dot indicators */}
          <div className="mt-3 flex justify-center gap-1.5">
            {photos.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`View slide ${idx + 1}`}
                onClick={() => setActiveSlide(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer border-0 ${
                  idx === activeSlide ? 'w-5 bg-[#302218]' : 'w-2 bg-[#302218]/40'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* After gallery: Precious moment video/reel showcase */}
      <div className="after-gallery w-full bg-[#302218] pt-16 pb-6">
        <div className="quoteGalleries mx-auto w-full max-w-[490px] px-4 text-center">
          <Reveal direction="up">
            <h1 className="font-seasons text-[2.3rem] text-white mb-6 capitalize">
              {INVITATION_DATA.preciousMoment.title}
            </h1>
          </Reveal>

          {/* Cinematic Highlight Reel Card (no external YouTube iframe errors) */}
          <div className="video relative mx-auto mb-10 overflow-hidden rounded-sm bg-[#1c130d] shadow-xl border border-white/10">
            <div className="relative aspect-video w-full overflow-hidden">
              <img
                src={
                  isPlayingShowcase
                    ? photos[activeSlide]
                    : INVITATION_DATA.preciousMoment.previewPhoto
                }
                alt="Precious moment wedding highlight"
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover object-center transition-transform duration-[4000ms] ease-out ${
                  isPlayingShowcase ? 'scale-110' : 'scale-100'
                }`}
              />
              <div
                className="absolute inset-0 flex flex-col items-center justify-center"
                style={{
                  background:
                    'radial-gradient(circle at center, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.72) 100%)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setIsPlayingShowcase((prev) => !prev)}
                  aria-label={isPlayingShowcase ? 'Pause precious moment reel' : 'Play precious moment reel'}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-[#302218] shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                >
                  {isPlayingShowcase ? (
                    <Pause className="h-6 w-6 fill-current" aria-hidden="true" />
                  ) : (
                    <Play className="h-6 w-6 fill-current ml-0.5" aria-hidden="true" />
                  )}
                </button>
                <p className="mt-3 text-[13px] font-light-body tracking-wide text-white/90">
                  {isPlayingShowcase
                    ? 'Playing Highlight Slideshow'
                    : `Prewedding Reel · ${INVITATION_DATA.preciousMoment.videoDurationLabel}`}
                </p>
              </div>
            </div>
          </div>

          <Reveal direction="fade">
            <p className="text-[14px] italic font-light-body text-white/95 leading-relaxed px-2">
              {INVITATION_DATA.preciousMoment.quote}
            </p>
            <p className="mt-2 text-[12px] font-light-body text-white/65">
              {INVITATION_DATA.preciousMoment.note}
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
};
