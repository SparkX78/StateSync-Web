import api from '../../services/api';
import { ApiResponse } from '../../types';
import {
  DeviceSession,
  HeartbeatRequestPayload,
  HeartbeatResponse,
  ResolveConflictRequest,
  ResolveConflictResponse,
  SyncAckResponse,
  SyncPullResponse,
  SyncPushRequestPayload,
  SyncPushResponse,
  SyncStatusResponse,
  WorkspaceConflict,
  WorkspaceSyncSnapshot,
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

  async getDevices(sessionId?: string): Promise<DeviceSession[]> {
    const res = await api.get<ApiResponse<DeviceSession[]>>('/sync/devices', {
      params: sessionId ? { sessionId } : undefined,
      headers: sessionId ? { 'X-Device-Session-Id': sessionId } : undefined,
    });
    return res.data.data;
  },

  async sendHeartbeat(payload: HeartbeatRequestPayload): Promise<HeartbeatResponse> {
    const res = await api.post<ApiResponse<HeartbeatResponse>>('/sync/heartbeat', payload);
    return res.data.data;
  },

  async getConflicts(includeResolved: boolean = false): Promise<WorkspaceConflict[]> {
    const res = await api.get<ApiResponse<WorkspaceConflict[]>>('/sync/conflicts', {
      params: { includeResolved },
    });
    return res.data.data;
  },

  async getConflictById(id: number): Promise<WorkspaceConflict> {
    const res = await api.get<ApiResponse<WorkspaceConflict>>(`/sync/conflicts/${id}`);
    return res.data.data;
  },

  async resolveConflict(
    id: number,
    payload: ResolveConflictRequest
  ): Promise<ResolveConflictResponse> {
    const res = await api.post<ApiResponse<ResolveConflictResponse>>(
      `/sync/conflicts/${id}/resolve`,
      payload
    );
    return res.data.data;
  },

  async getAuthorizedWorkspace(
    workspaceId: number,
    sessionId?: string
  ): Promise<WorkspaceSyncSnapshot> {
    const res = await api.get<ApiResponse<WorkspaceSyncSnapshot>>(
      `/sync/workspace/${workspaceId}`,
      {
        headers: sessionId ? { 'X-Device-Session-Id': sessionId } : undefined,
      }
    );
    return res.data.data;
  },
};
