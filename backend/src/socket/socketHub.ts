import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

class SocketHub {
  private io: SocketIOServer | null = null;

  public init(server: HttpServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: env.clientOrigin,
        credentials: true,
      },
    });

    this.io.use((socket, next) => {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        this.parseCookieToken(socket.handshake.headers.cookie);

      if (!token) {
        return next(new Error('Authentication required'));
      }
      try {
        const decoded = jwt.verify(token, env.jwtSecret);
        socket.data.user = decoded;
        next();
      } catch {
        next(new Error('Invalid token'));
      }
    });

    this.io.on('connection', (socket) => {
      console.log(`[Socket.IO] Client connected: ${socket.id}`);
      socket.on('disconnect', () => {
        console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
      });
    });

    return this.io;
  }

  private parseCookieToken(cookieHeader?: string): string | null {
    if (!cookieHeader) return null;
    const match = cookieHeader
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith('aquasentinel_token='));
    return match ? decodeURIComponent(match.split('=')[1] || '') : null;
  }

  public emit(event: string, payload: unknown) {
    if (this.io) {
      this.io.emit(event, payload);
    }
  }

  public getIO() {
    return this.io;
  }
}

export const socketHub = new SocketHub();
