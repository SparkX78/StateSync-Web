import { useContext } from 'react';
import { StateSyncContext, StateSyncContextValue } from './StateSyncProvider';

export function useStateSync(): StateSyncContextValue {
  const context = useContext(StateSyncContext);
  if (!context) {
    throw new Error('useStateSync must be used within a StateSyncProvider');
  }
  return context;
}
