import React from 'react';
import { Monitor, Smartphone, Wifi, WifiOff, RefreshCw, Clock } from 'lucide-react';
import { DeviceSession } from '../statesync/sync/syncTypes';

interface ActiveDevicesPanelProps {
  devices: DeviceSession[];
  onRefresh?: () => void;
}

export const ActiveDevicesPanel: React.FC<ActiveDevicesPanelProps> = ({
  devices,
  onRefresh,
}) => {
  const formatTime = (iso?: string) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
    } catch {
      return iso;
    }
  };

  const getBadgeStyle = (status: DeviceSession['connectionStatus']) => {
    switch (status) {
      case 'CONNECTED':
        return 'bg-[#EBF8F0] text-[#249B52] border-[#249B52]/20';
      case 'ONLINE':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'DISCONNECTED':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-gray-100 text-gray-600 border-gray-200';
    }
  };

  return (
    <div
      data-testid="active-devices-panel"
      className="bg-white rounded-3xl border border-[#EEEEEE] p-5 sm:p-6 shadow-sm space-y-4"
    >
      <div className="flex items-center justify-between border-b border-[#EEEEEE] pb-3">
        <div className="flex items-center gap-2">
          <Monitor className="w-4 h-4 text-[#F46A0B]" />
          <h2 className="font-extrabold text-base text-[#202020]">
            Active Devices & Sessions ({devices.length})
          </h2>
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#EEEEEE] hover:border-[#F46A0B] text-[11px] font-bold text-[#444444] rounded-xl transition-colors"
          >
            <RefreshCw className="w-3 h-3 text-[#F46A0B]" />
            <span>Refresh</span>
          </button>
        )}
      </div>

      {devices.length === 0 ? (
        <p className="text-xs text-[#777777] py-4 text-center">
          No active sessions recorded yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {devices.map((dev) => {
            const isMobile =
              dev.deviceLabel.includes('Android') || dev.deviceLabel.includes('iOS');
            const Icon = isMobile ? Smartphone : Monitor;

            return (
              <div
                key={dev.sessionId}
                className={`p-4 rounded-2xl border space-y-2 text-xs ${
                  dev.currentDevice
                    ? 'border-[#F46A0B]/40 bg-[#FFFDFC]'
                    : 'border-[#EEEEEE] bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="w-4 h-4 text-[#F46A0B] flex-shrink-0" />
                    <span className="font-bold text-[#202020] truncate">
                      {dev.deviceLabel}
                    </span>
                    {dev.currentDevice && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#F46A0B] text-white flex-shrink-0">
                        This Device
                      </span>
                    )}
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border flex-shrink-0 ${getBadgeStyle(
                      dev.connectionStatus
                    )}`}
                  >
                    {dev.websocketConnected ? (
                      <Wifi className="w-3 h-3" />
                    ) : (
                      <WifiOff className="w-3 h-3" />
                    )}
                    <span>{dev.connectionStatus}</span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#666666]">
                  <span>
                    Route: <strong className="text-[#202020]">{dev.lastRoute || '/'}</strong>
                  </span>
                  <span>
                    Version: <strong className="text-[#F46A0B]">v{dev.lastKnownVersion}</strong>
                  </span>
                </div>

                <div className="flex items-center justify-between text-[10px] text-[#888888] pt-1 border-t border-[#F5F5F5]">
                  <span className="font-mono truncate max-w-[160px]">{dev.sessionId}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{formatTime(dev.lastActivityAt)}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
