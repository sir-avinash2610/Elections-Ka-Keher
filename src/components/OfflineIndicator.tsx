import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="safe-bottom pointer-events-none fixed left-3 z-[70] inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-950/95 px-3 py-1 text-[10px] font-extrabold text-amber-200 shadow-lg">
      <WifiOff className="h-3 w-3 text-amber-300" />
      <span>Offline Mode — Playing Cached</span>
    </div>
  );
};
