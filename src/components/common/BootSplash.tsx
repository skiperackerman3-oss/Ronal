import React from 'react';

export const BootSplash: React.FC = () => {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0b0b10',
        color: '#e7e5e4',
        fontFamily: 'system-ui, sans-serif'
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: 0.4 }}>Centroamérica Manager</div>
        <div style={{ marginTop: 8, fontSize: 13, color: '#a8a29e' }}>Cargando partida…</div>
      </div>
    </div>
  );
};
