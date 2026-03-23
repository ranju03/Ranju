'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';

interface UseSocketProps {
  roomId: string;
  role: 'worker' | 'hr';
  userId: string;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: any) => void;
}

interface UseSocketReturn {
  socket: Socket | null;
  isConnected: boolean;
  joinRoom: () => void;
  emit: (event: string, data: any) => void;
  on: (event: string, callback: (data: any) => void) => void;
  off: (event: string, callback?: (data: any) => void) => void;
}

export function useSocket({
  roomId,
  role,
  userId,
  onConnect,
  onDisconnect,
  onError
}: UseSocketProps): UseSocketReturn {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const callbacksRef = useRef<Map<string, Set<(data: any) => void>>>(new Map());

  useEffect(() => {
    const socket = io(process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:5000', {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 20000
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Socket connected:', socket.id);
      setIsConnected(true);
      onConnect?.();
    });

    socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      setIsConnected(false);
      onDisconnect?.();
    });

    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      onError?.(error);
    });

    socket.on('error', (error) => {
      console.error('Socket error:', error);
      onError?.(error);
    });

    const eventHandler = (event: string, data: any) => {
      const callbacks = callbacksRef.current.get(event);
      if (callbacks) {
        callbacks.forEach(callback => callback(data));
      }
    };

    socket.onAny(eventHandler);

    return () => {
      socket.offAny(eventHandler);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [onConnect, onDisconnect, onError]);

  const joinRoom = useCallback(() => {
    if (socketRef.current && isConnected) {
      socketRef.current.emit('join-room', { roomId, role, userId });
    }
  }, [roomId, role, userId, isConnected]);

  const emit = useCallback((event: string, data: any) => {
    if (socketRef.current && isConnected) {
      socketRef.current.emit(event, { roomId, ...data });
    }
  }, [roomId, isConnected]);

  const on = useCallback((event: string, callback: (data: any) => void) => {
    if (!callbacksRef.current.has(event)) {
      callbacksRef.current.set(event, new Set());
    }
    callbacksRef.current.get(event)?.add(callback);
  }, []);

  const off = useCallback((event: string, callback?: (data: any) => void) => {
    if (callback) {
      callbacksRef.current.get(event)?.delete(callback);
    } else {
      callbacksRef.current.delete(event);
    }
  }, []);

  return {
    socket: socketRef.current,
    isConnected,
    joinRoom,
    emit,
    on,
    off
  };
}
