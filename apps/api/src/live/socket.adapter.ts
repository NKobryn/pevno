import type { INestApplication } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions } from 'socket.io';
import { Bucket } from './bucket.js';

/**
 * `@WebSocketGateway({ cors })` is read before the configuration is loaded,
 * so the allowed address is passed in here instead.
 */
export class SocketAdapter extends IoAdapter {
  constructor(
    app: INestApplication,
    private readonly origin: string,
  ) {
    super(app);
  }

  override createIOServer(port: number, options?: ServerOptions) {
    const server = super.createIOServer(port, {
      ...options,
      cors: { origin: this.origin },
      // The longest honest message is a code with a key.
      maxHttpBufferSize: 10_000,
      // A phone without network is noticed in 20 seconds instead of 45.
      pingInterval: 10_000,
      pingTimeout: 10_000,
    } as ServerOptions) as Server;
    server.on('connection', (socket) => {
      const bucket = new Bucket(40, 10);
      // Nobody taps this fast: it is a script, so the connection is closed.
      socket.use((_, next) =>
        bucket.take() ? next() : socket.disconnect(true),
      );
    });
    return server;
  }
}
