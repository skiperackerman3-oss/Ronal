import React, { ReactNode } from 'react';
import { Header } from './Header';

interface AppLayoutProps {
  children: ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  return (
    <div className="flex min-h-screen flex-col bg-[#0b0b10] font-sans text-stone-100 antialiased">
      <Header />
      <main className="flex-1 overflow-y-auto p-3.5 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-5xl">
          {children}
        </div>
      </main>
    </div>
  );
};
