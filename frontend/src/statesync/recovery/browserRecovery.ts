import { Cart } from '../../types';
import { isMeaningfulRestorableState } from '../stateSerializer';
import { WorkingStatePayload } from '../stateTypes';
import { recoveryService } from './recoveryService';

export interface RecoveredLocalSession {
  recovered: boolean;
  state: WorkingStatePayload | null;
  cachedCart: Cart | null;
  localVersion: number;
  serverVersion: number;
  pendingCount: number;
  failedCount: number;
  lastLocalSaveAt: string | null;
  lastSuccessfulSync: string | null;
}

const SESSION_RECOVERY_NOTICE_KEY = 'statesync_day3_recovered_once';

export const browserRecovery = {
  async inspectAndPrepareLocalRecovery(
    userId: number,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<RecoveredLocalSession> {
    const bundle = await recoveryService.loadLocalRecoveryBundle(userId, workspaceKey);
    const candidateState =
      bundle.workspaceRecord?.currentState ?? bundle.latestSnapshot?.stateData ?? null;

    const pendingCount = bundle.pendingOperations.length;
    const failedCount = bundle.failedOperations.length;

    const meaningfulState = isMeaningfulRestorableState(candidateState);
    const hasPendingCart =
      Boolean(bundle.cachedCart?.items?.length) && (pendingCount > 0 || meaningfulState);

    if (!candidateState || (!meaningfulState && pendingCount === 0 && !hasPendingCart)) {
      return {
        recovered: false,
        state: null,
        cachedCart: bundle.cachedCart,
        localVersion: bundle.workspaceRecord?.localVersion ?? 0,
        serverVersion:
          bundle.syncMetadata?.lastServerVersion ?? bundle.workspaceRecord?.serverVersion ?? 0,
        pendingCount,
        failedCount,
        lastLocalSaveAt: bundle.workspaceRecord?.updatedAt ?? null,
        lastSuccessfulSync: bundle.syncMetadata?.lastSuccessfulSync ?? null,
      };
    }

    // Safety: never treat an offline/local checkout state as a completed placed order
    const safeState: WorkingStatePayload = {
      ...candidateState,
      checkout: {
        ...candidateState.checkout,
        completed: false,
      },
    };

    return {
      recovered: true,
      state: safeState,
      cachedCart: bundle.cachedCart,
      localVersion:
        bundle.workspaceRecord?.localVersion ?? bundle.latestSnapshot?.version ?? 0,
      serverVersion:
        bundle.syncMetadata?.lastServerVersion ?? bundle.workspaceRecord?.serverVersion ?? 0,
      pendingCount,
      failedCount,
      lastLocalSaveAt:
        bundle.workspaceRecord?.updatedAt ?? bundle.latestSnapshot?.createdAt ?? null,
      lastSuccessfulSync: bundle.syncMetadata?.lastSuccessfulSync ?? null,
    };
  },

  hasAlreadyNotifiedThisTab(userId: number): boolean {
    try {
      return sessionStorage.getItem(SESSION_RECOVERY_NOTICE_KEY) === String(userId);
    } catch {
      return false;
    }
  },

  markNotifiedThisTab(userId: number): void {
    try {
      sessionStorage.setItem(SESSION_RECOVERY_NOTICE_KEY, String(userId));
    } catch {
      // ignore
    }
  },

  clearTabNotificationFlag(): void {
    try {
      sessionStorage.removeItem(SESSION_RECOVERY_NOTICE_KEY);
    } catch {
      // ignore
    }
  },
};
