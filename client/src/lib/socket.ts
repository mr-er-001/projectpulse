import { io, type Socket } from 'socket.io-client'
import { isDemoMode } from './api'

let socket: Socket | null = null

export function connectSocket(): Socket | null {
  if (isDemoMode()) return null
  if (!socket) {
    socket = io({
      withCredentials: true,
      autoConnect: true,
      reconnectionAttempts: 5,
    })
  }
  return socket
}

export function disconnectSocket(): void {
  socket?.disconnect()
  socket = null
}
