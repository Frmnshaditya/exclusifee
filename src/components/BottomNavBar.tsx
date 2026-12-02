import React from 'react';
import { Heart, Images, Calendar, Map, PenSquare } from 'lucide-react';

export type NavSectionId = 'coupleProfile' | 'galleries' | 'countdown' | 'maps' | 'wishes';

interface NavItem {
  id: NavSectionId;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'coupleProfile', label: 'Couple', Icon: Heart },
  { id: 'galleries', label: 'Galleries', Icon: Images },
  { id: 'countdown', label: 'Date', Icon: Calendar },
  { id: 'maps', label: 'Location', Icon: Map },
  { id: 'wishes', label: 'Wishes', Icon: PenSquare },
];

interface BottomNavBarProps {
  activeSection: NavSectionId;
  onNavigate: (id: NavSectionId) => void;
  orientation: 'mobile' | 'desktop';
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeSection,
  onNavigate,
  orientation,
}) => {
  if (orientation === 'desktop') {
    return (
      <nav
        aria-label="Invitation sections"
        className="dj-bottom-bar-desktop"
      >
        <div className="wrapper">
          <ul>
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = activeSection === id;
              return (
                <li key={id}>
                  <button
                    type="button"
                    aria-label={label}
                    aria-current={active ? 'location' : undefined}
                    onClick={() => onNavigate(id)}
                    className={active ? 'active' : ''}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>
    );
  }

  return (
    <nav
      id="bottom-bar"
      aria-label="Invitation sections"
      className="dj-bottom-bar lg:hidden"
    >
      <div className="wrapper">
        <ul>
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeSection === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-label={label}
                  aria-current={active ? 'location' : undefined}
                  onClick={() => onNavigate(id)}
                  className={active ? 'active min-h-[36px]' : 'min-h-[36px]'}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
};
