import React from 'react';
import { Music, VolumeX } from 'lucide-react';

interface MusicControlProps {
  isPlaying: boolean;
  onToggle: () => void;
}

export const MusicControl: React.FC<MusicControlProps> = ({ isPlaying, onToggle }) => {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isPlaying ? 'Pause background music' : 'Play background music'}
      aria-pressed={isPlaying}
      className={`fixed top-3 right-3 z-[95] flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white text-[#302218] shadow-md cursor-pointer transition-all hover:scale-105 active:scale-95 ${
        isPlaying ? '' : 'opacity-80 grayscale'
      }`}
    >
      {isPlaying ? (
        <Music className="h-4 w-4" aria-hidden="true" />
      ) : (
        <VolumeX className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
};
