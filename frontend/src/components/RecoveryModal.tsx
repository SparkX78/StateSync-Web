import React, { useState } from 'react';
import { History, RotateCcw, Sparkles, Clock, AlertTriangle, X } from 'lucide-react';
import { useStateSync } from '../statesync/useStateSync';

export const RecoveryModal: React.FC = () => {
  const {
    recoveryPromptOpen,
    latestPersisted,
    restorePreviousSession,
    dismissRecoveryPrompt,
    recoveryWarnings,
    clearRecoveryWarnings,
  } = useStateSync();

  const [restoring, setRestoring] = useState(false);

  const handleRestore = async () => {
    try {
      setRestoring(true);
      await restorePreviousSession();
    } finally {
      setRestoring(false);
    }
  };

  const formatTimestamp = (iso?: string | null) => {
    if (!iso) return 'Recently';
    try {
      return new Date(iso).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return iso;
    }
  };

  const savedRoute = latestPersisted?.stateData?.navigation?.currentRoute || '/';
  const savedStage = latestPersisted?.stateData?.ordering?.currentStage || 'BROWSING';
  const savedCartCount = latestPersisted?.stateData?.ordering?.cartItemIds?.length || 0;

  return (
    <>
      {/* Recovery Prompt Modal */}
      {recoveryPromptOpen && latestPersisted?.hasState && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-5 shadow-2xl border border-[#EEEEEE]">
            <div className="w-12 h-12 rounded-2xl bg-[#FFF4ED] text-[#F46A0B] flex items-center justify-center mx-auto shadow-sm">
              <History className="w-6 h-6" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="font-extrabold text-lg sm:text-xl text-[#202020]">
                Welcome Back! Your previous session is available.
              </h3>
              <p className="text-xs sm:text-sm text-[#777777] leading-relaxed">
                We found your last saved activity. Would you like to continue where you left off?
              </p>
            </div>

            {/* Session Snapshot Summary */}
            <div className="bg-[#FFFDFC] border border-[#EEEEEE] rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#777777]">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Clock className="w-3.5 h-3.5 text-[#F46A0B]" />
                  Last saved
                </span>
                <span className="font-bold text-[#202020]">
                  {formatTimestamp(latestPersisted.lastUpdatedAt)}
                </span>
              </div>

              <div className="flex items-center justify-between text-[#777777]">
                <span>Stage & Route</span>
                <span className="font-bold text-[#202020]">
                  {savedStage} ({savedRoute})
                </span>
              </div>

              <div className="flex items-center justify-between text-[#777777]">
                <span>Snapshot Version</span>
                <span className="font-bold text-[#F46A0B]">
                  v{latestPersisted.currentVersion} • {savedCartCount} cart item(s)
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={dismissRecoveryPrompt}
                disabled={restoring}
                className="w-full py-3 border border-[#DDDDDD] hover:border-gray-400 text-[#444444] font-bold text-xs rounded-2xl hover:bg-gray-50 transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Start Fresh</span>
              </button>

              <button
                type="button"
                onClick={handleRestore}
                disabled={restoring}
                className="w-full py-3 bg-[#F46A0B] hover:bg-[#D94D00] disabled:bg-gray-400 text-white font-bold text-xs rounded-2xl transition-colors shadow-lg hover:shadow-orange-500/25 inline-flex items-center justify-center gap-1.5"
              >
                {restoring ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore My Session</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Recovery Warnings Banner */}
      {recoveryWarnings.length > 0 && (
        <div className="fixed bottom-6 right-4 sm:right-6 z-40 max-w-md bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-4 shadow-xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1 text-xs space-y-1">
            <p className="font-bold text-amber-950">Session Restored with Updates</p>
            <ul className="list-disc list-inside space-y-0.5 text-amber-800">
              {recoveryWarnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
          <button
            onClick={clearRecoveryWarnings}
            className="text-amber-700 hover:text-amber-950 p-1"
            aria-label="Dismiss warnings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
};
