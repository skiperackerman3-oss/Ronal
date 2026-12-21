import React, { useEffect, useState } from 'react';
import { getStorageAdapter } from '../../platform/storageFactory';
import type { StorageWriteError } from '../../platform/storageAdapter';

export const StorageErrorBanner: React.FC = () => {
  const [error, setError] = useState<StorageWriteError | null>(() => getStorageAdapter().getLastError());

  useEffect(() => {
    const adapter = getStorageAdapter();
    setError(adapter.getLastError());
    return adapter.onWriteError(next => {
      setError(next);
    });
  }, []);

  if (!error) {
    return null;
  }

  return (
    <div
      role="status"
      style={{
        position: 'fixed',
        left: 12,
        right: 12,
        bottom: 12,
        zIndex: 200,
        background: '#3f1d1d',
        color: '#fecaca',
        border: '1px solid #7f1d1d',
        borderRadius: 10,
        padding: '10px 12px',
        fontSize: 12,
        display: 'flex',
        gap: 12,
        alignItems: 'center',
        justifyContent: 'space-between'
      }}
    >
      <span>No se pudo guardar la partida en el almacenamiento. Se reintentará automáticamente.</span>
      <button
        type="button"
        onClick={() => {
          getStorageAdapter().clearLastError();
          setError(null);
        }}
        style={{
          background: 'transparent',
          color: '#fecaca',
          border: '1px solid #7f1d1d',
          borderRadius: 8,
          padding: '4px 8px',
          cursor: 'pointer'
        }}
      >
        Cerrar
      </button>
    </div>
  );
};
