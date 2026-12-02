import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { INVITATION_DATA, LoveStoryItem } from '../data/invitationData';
import { Reveal } from './Reveal';

interface LoveStorySectionProps {
  onSelectStory: (story: LoveStoryItem) => void;
}

export const LoveStorySection: React.FC<LoveStorySectionProps> = ({ onSelectStory }) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const handleNudge = (dir: 'prev' | 'next') => {
    const el = scrollerRef.current;
    if (!el) return;
    const offset = dir === 'next' ? 190 : -190;
    el.scrollBy({ left: offset, behavior: 'smooth' });
  };

  return (
    <section
      id="story"
      className="relative w-full bg-[#302218] py-[30px] overflow-x-clip"
    >
      <div className="mx-auto w-full max-w-[500px] px-4">
        <Reveal direction="up">
          <h1 className="font-seasons text-center text-[2.3rem] leading-tight text-white capitalize mb-7">
            Our Love Story
          </h1>
        </Reveal>

        <Reveal direction="right" className="relative">
          {/* Left / Right horizontal scroll controls */}
          <button
            type="button"
            aria-label="Previous love story chapter"
            onClick={() => handleNudge('prev')}
            className="absolute left-0 top-[36%] z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#302218]/75 text-white/90 border border-white/25 hover:bg-white hover:text-[#302218] transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Next love story chapter"
            onClick={() => handleNudge('next')}
            className="absolute right-0 top-[36%] z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#302218]/75 text-white/90 border border-white/25 hover:bg-white hover:text-[#302218] transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <div
            ref={scrollerRef}
            className="no-scrollbar flex items-start gap-5 overflow-x-auto px-9 py-2 snap-x snap-mandatory"
          >
            {INVITATION_DATA.loveStories.map((story) => (
              <div
                key={story.id}
                className="shrink-0 w-[148px] text-center snap-center"
              >
                <button
                  type="button"
                  onClick={() => onSelectStory(story)}
                  className="group block w-full cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-2 focus-visible:outline-white rounded-xl"
                >
                  <div className="relative mx-auto h-[142px] w-[142px] overflow-hidden rounded-full border-[4px] border-dashed border-white p-1 transition-transform duration-300 group-hover:scale-[1.03]">
                    <img
                      src={story.imageUrl}
                      alt={story.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full rounded-full object-cover object-top"
                    />
                  </div>
                  <p className="mt-3 mb-0 text-[15px] font-black-body text-white">
                    {story.title}
                  </p>
                  <p className="mt-0.5 text-[12px] font-light-body text-white/70">
                    {story.date}
                  </p>
                </button>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
};
