import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import { WorkingStatePayload } from '../stateTypes';
import { SyncEventMessage, WebSocketConnectionState } from '../sync/syncTypes';

export interface WebSocketConnectParams {
  token: string;
  sessionId: string;
  deviceLabel: string;
  workspaceId?: number | null;
  onStatusChange: (status: WebSocketConnectionState) => void;
  onEvent: (event: SyncEventMessage) => void;
}

class WebSocketManager {
  private client: Client | null = null;
  private workspaceSub: StompSubscription | null = null;
  private userSyncSub: StompSubscription | null = null;
  private currentWorkspaceId: number | null = null;
  private currentToken: string | null = null;
  private intentionalDisconnect = false;
  private statusCallback: ((status: WebSocketConnectionState) => void) | null = null;
  private eventCallback: ((event: SyncEventMessage) => void) | null = null;

  private buildBrokerUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  connect(params: WebSocketConnectParams): void {
    const { token, sessionId, deviceLabel, workspaceId, onStatusChange, onEvent } = params;
    this.statusCallback = onStatusChange;
    this.eventCallback = onEvent;

    if (workspaceId && workspaceId > 0) {
      this.currentWorkspaceId = workspaceId;
    }

    if (this.client && this.client.active && this.currentToken === token) {
      if (workspaceId && workspaceId > 0) {
        this.subscribeWorkspace(workspaceId);
      }
      return;
    }

    this.disconnect();
    this.intentionalDisconnect = false;
    this.currentToken = token;
    this.statusCallback?.('CONNECTING');

    const client = new Client({
      brokerURL: this.buildBrokerUrl(),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
        'X-Device-Session-Id': sessionId,
        'X-Device-Label': deviceLabel,
      },
      reconnectDelay: 3000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        this.statusCallback?.('CONNECTED');
        this.userSyncSub?.unsubscribe();
        this.userSyncSub = client.subscribe('/user/queue/sync', (msg: IMessage) => {
          this.handleIncomingMessage(msg);
        });
        if (this.currentWorkspaceId && this.currentWorkspaceId > 0) {
          this.subscribeWorkspace(this.currentWorkspaceId);
        }
      },
      onWebSocketClose: () => {
        this.workspaceSub = null;
        this.userSyncSub = null;
        if (!this.intentionalDisconnect) {
          this.statusCallback?.(navigator.onLine ? 'RECONNECTING' : 'DISCONNECTED');
        } else {
          this.statusCallback?.('DISCONNECTED');
        }
      },
      onStompError: () => {
        if (!this.intentionalDisconnect) {
          this.statusCallback?.('DISCONNECTED');
        }
      },
      onWebSocketError: () => {
        if (!this.intentionalDisconnect) {
          this.statusCallback?.(navigator.onLine ? 'RECONNECTING' : 'DISCONNECTED');
        }
      },
    });

    this.client = client;
    client.activate();
  }

  subscribeWorkspace(workspaceId: number): void {
    if (!workspaceId || workspaceId <= 0) return;
    if (this.currentWorkspaceId === workspaceId && this.workspaceSub) {
      return;
    }
    this.currentWorkspaceId = workspaceId;
    if (!this.client || !this.client.connected) {
      return;
    }
    this.workspaceSub?.unsubscribe();
    this.workspaceSub = this.client.subscribe(
      `/topic/workspace/${workspaceId}`,
      (msg: IMessage) => {
        this.handleIncomingMessage(msg);
      }
    );
  }

  isConnected(): boolean {
    return Boolean(this.client && this.client.connected);
  }

  publishStateUpdate(payload: {
    workspaceKey: string;
    expectedVersion: number;
    sessionId: string;
    deviceLabel: string;
    captureReason: string;
    forceCheckpoint?: boolean;
    stateData: WorkingStatePayload;
  }): boolean {
    if (!this.client || !this.client.connected) {
      return false;
    }
    try {
      this.client.publish({
        destination: '/app/state/update',
        body: JSON.stringify(payload),
      });
      return true;
    } catch {
      return false;
    }
  }

  disconnect(): void {
    this.intentionalDisconnect = true;
    this.currentToken = null;
    try {
      this.workspaceSub?.unsubscribe();
      this.userSyncSub?.unsubscribe();
    } catch {
      // ignore unsubscribe errors on closing socket
    }
    this.workspaceSub = null;
    this.userSyncSub = null;
    if (this.client) {
      const toDeactivate = this.client;
      this.client = null;
      void toDeactivate.deactivate();
    }
    this.statusCallback?.('DISCONNECTED');
  }

  private handleIncomingMessage(msg: IMessage): void {
    if (!msg.body) return;
    try {
      const parsed = JSON.parse(msg.body) as SyncEventMessage;
      this.eventCallback?.(parsed);
    } catch {
      // ignore malformed payloads
    }
  }
}

export const webSocketManager = new WebSocketManager();
