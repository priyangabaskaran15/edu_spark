import { io, Socket } from 'socket.io-client';

class SocketService {
  private socket: Socket | null = null;

  connect() {
    if (!this.socket) {
      this.socket = io(window.location.origin);
      
      this.socket.on('connect', () => {
        console.log('Connected to real-time server');
      });

      this.socket.on('disconnect', () => {
        console.log('Disconnected from real-time server');
      });
    }
    return this.socket;
  }

  joinRoom(roomId: string) {
    this.socket?.emit('join-room', roomId);
  }

  sendMessage(roomId: string, message: string, user: any) {
    this.socket?.emit('send-message', { roomId, message, user });
  }

  onStudentCount(callback: (count: number) => void) {
    this.socket?.on('student-count', callback);
  }

  onNewMessage(callback: (message: any) => void) {
    this.socket?.on('new-message', callback);
  }

  onPreviousMessages(callback: (messages: any[]) => void) {
    this.socket?.on('previous-messages', callback);
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }
}

export const socketService = new SocketService();
