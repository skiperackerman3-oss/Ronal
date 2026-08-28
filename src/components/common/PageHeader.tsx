import React, { ReactNode } from 'react';
import { IconHelper } from './IconHelper';

interface PageHeaderProps {
  id?: string;
  title: string;
  subtitle: string;
  iconName: string;
  badgeText?: string;
  actions?: ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  id = 'page-header',
  title,
  subtitle,
  iconName,
  badgeText,
  actions
}) => {
  return (
    <div
      id={id}
      className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-stone-800 pb-4"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-950/80 text-red-400 border border-red-800/60 shadow-md">
          <IconHelper name={iconName} className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase">{title}</h1>
            {badgeText && (
              <span className="inline-flex items-center rounded-md bg-red-950/90 px-2 py-0.5 text-xs font-bold text-red-300 border border-red-800/60">
                {badgeText}
              </span>
            )}
          </div>
          <p className="text-xs text-stone-400 mt-0.5">{subtitle}</p>
        </div>
      </div>

      {actions && (
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {actions}
        </div>
      )}
    </div>
  );
};
