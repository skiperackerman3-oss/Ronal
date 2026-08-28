import React from 'react';
import { useNavigation } from '../../context/NavigationContext';
import { ClubProfile } from '../../types';

interface ClubClickableProps {
  club: string | ClubProfile | null | undefined;
  children?: React.ReactNode;
  className?: string;
  initialTab?: 'plantilla' | 'finanzas' | 'informacion' | 'calendario';
  flag?: string;
  name?: string;
  showIcon?: boolean;
}

export const ClubClickable: React.FC<ClubClickableProps> = ({
  club,
  children,
  className = '',
  initialTab = 'plantilla' as const,
  flag,
  name,
  showIcon = false
}) => {
  const { inspectClub } = useNavigation();

  if (!club) {
    return <>{children || name || ''}</>;
  }

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    inspectClub(club, initialTab);
  };

  if (children) {
    return (
      <span
        onClick={handleClick}
        className={`cursor-pointer transition-all hover:opacity-85 hover:underline decoration-stone-500 underline-offset-2 ${className}`}
        title="Ver detalles del club"
        role="button"
        tabIndex={0}
      >
        {children}
      </span>
    );
  }

  const displayName = name || (typeof club === 'object' ? club.name : club);
  const displayFlag = flag || (typeof club === 'object' ? club.countryFlag : undefined);

  return (
    <span
      onClick={handleClick}
      className={`inline-flex items-center gap-1.5 cursor-pointer hover:text-amber-300 transition-colors ${className}`}
      title={`Ver menú de ${displayName}`}
      role="button"
      tabIndex={0}
    >
      {displayFlag && <span className="text-sm">{displayFlag}</span>}
      <span className="font-semibold hover:underline decoration-amber-500/50 underline-offset-2">{displayName}</span>
      {showIcon && <span className="text-[10px] text-amber-400 font-bold bg-amber-950/60 px-1 py-0.2 rounded">👁</span>}
    </span>
  );
};
