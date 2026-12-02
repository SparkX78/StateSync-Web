import api from '../services/api';
import { ApiResponse } from '../types';
import {
  CaptureStateRequest,
  CaptureStateResponse,
  LatestStateResponse,
  RecoverStateResponse,
  SnapshotDetail,
  SnapshotHistoryPage,
} from './stateTypes';

export const stateSyncService = {
  async captureState(payload: CaptureStateRequest): Promise<CaptureStateResponse> {
    const res = await api.post<ApiResponse<CaptureStateResponse>>('/state/capture', payload);
    return res.data.data;
  },

  async getLatestState(workspaceKey: string = 'chatakedar-web'): Promise<LatestStateResponse> {
    const res = await api.get<ApiResponse<LatestStateResponse>>('/state/latest', {
      params: { workspaceKey },
    });
    return res.data.data;
  },

  async getHistory(
    page: number = 0,
    size: number = 20,
    workspaceKey: string = 'chatakedar-web'
  ): Promise<SnapshotHistoryPage> {
    const res = await api.get<ApiResponse<SnapshotHistoryPage>>('/state/history', {
      params: { page, size, workspaceKey },
    });
    return res.data.data;
  },

  async getSnapshotById(id: number): Promise<SnapshotDetail> {
    const res = await api.get<ApiResponse<SnapshotDetail>>(`/state/${id}`);
    return res.data.data;
  },

  async recoverSnapshot(
    id: number,
    recoveryReason: string = 'USER_RESTORE_SESSION'
  ): Promise<RecoverStateResponse> {
    const res = await api.post<ApiResponse<RecoverStateResponse>>(`/state/recover/${id}`, {
      recoveryReason,
    });
    return res.data.data;
  },
};
