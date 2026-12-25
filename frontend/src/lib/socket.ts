// =============================================
// Socket.io Client Singleton
// =============================================

import { io, Socket } from 'socket.io-client';

const DEFAULT_SOCKET_URL = 'http://localhost:5000';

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

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(getSocketBaseUrl(), {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return socketInstance;
}
