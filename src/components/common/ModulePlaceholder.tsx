import React, { ReactNode } from 'react';
import { IconHelper } from './IconHelper';

interface ModulePlaceholderProps {
  id?: string;
  title: string;
  iconName: string;
  description: string;
  children?: ReactNode;
  statusBadge?: string;
}

export const ModulePlaceholder: React.FC<ModulePlaceholderProps> = ({
  id,
  title,
  iconName,
  description,
  children,
  statusBadge
}) => {
  return (
    <div
      id={id}
      className="rounded-2xl border border-stone-800 bg-[#14141d] p-4 sm:p-5 shadow-md transition-all hover:border-stone-700"
    >
      <div className="flex items-center justify-between border-b border-stone-800/80 pb-3 mb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-950/60 text-red-400 border border-red-900/40">
            <IconHelper name={iconName} className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-tight">{title}</h3>
            <p className="text-[11px] text-stone-400">{description}</p>
          </div>
        </div>
        {statusBadge && (
          <span className="rounded-md bg-emerald-950/80 px-2 py-0.5 text-xs font-bold text-emerald-400 border border-emerald-800/60">
            {statusBadge}
          </span>
        )}
      </div>

      <div>
        {children}
      </div>
    </div>
  );
};
