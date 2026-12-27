// =============================================
// Socket.io Client Singleton
// =============================================

import { io, Socket } from 'socket.io-client';

const DEFAULT_SOCKET_URL = 'http://localhost:5000';
const TOKEN_KEY = 'digimenu_admin_token';

let socketInstance: Socket | null = null;

export function getSocketBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SOCKET_URL || DEFAULT_SOCKET_URL;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1' && configured.includes('localhost')) {
      return configured.replace('localhost', host);
    }
  }
  return configured;
}

function readTabToken(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return sessionStorage.getItem(TOKEN_KEY) || undefined;
}

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(getSocketBaseUrl(), {
      withCredentials: true,
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      autoConnect: true,
      auth: (cb) => {
        cb({ token: readTabToken() });
      },
    });
  }
  return socketInstance;
}

/**
 * Re-authenticates the active socket after admin/staff sign-in or sign-out
 * so the backend immediately moves the socket into the new store room.
 */
export function reconnectSocketWithAuth(): void {
  if (!socketInstance) return;
  socketInstance.disconnect();
  socketInstance.connect();
}
