import api from '../../services/api';
import { ApiResponse } from '../../types';
import {
  SyncAckResponse,
  SyncPullResponse,
  SyncPushRequestPayload,
  SyncPushResponse,
  SyncStatusResponse,
} from './syncTypes';

export const syncService = {
  async pushOperations(payload: SyncPushRequestPayload): Promise<SyncPushResponse> {
    const res = await api.post<ApiResponse<SyncPushResponse>>('/sync/push', payload);
    return res.data.data;
  },

  async pullChanges(
    workspaceKey: string = 'chatakedar-web',
    sinceVersion: number = 0
  ): Promise<SyncPullResponse> {
    const res = await api.get<ApiResponse<SyncPullResponse>>('/sync/pull', {
      params: { workspaceKey, sinceVersion },
    });
    return res.data.data;
  },

  async getStatus(workspaceKey: string = 'chatakedar-web'): Promise<SyncStatusResponse> {
    const res = await api.get<ApiResponse<SyncStatusResponse>>('/sync/status', {
      params: { workspaceKey },
    });
    return res.data.data;
  },

  async acknowledgeOperations(
    operationIds: string[],
    workspaceKey: string = 'chatakedar-web'
  ): Promise<SyncAckResponse> {
    const res = await api.post<ApiResponse<SyncAckResponse>>('/sync/ack', {
      workspaceKey,
      operationIds,
    });
    return res.data.data;
  },
};
