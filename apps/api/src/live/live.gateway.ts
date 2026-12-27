import { SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { ClientToServerEvents } from '@pevno/contract';

/** Everything that happens in real time. */
@WebSocketGateway()
export class LiveGateway {
  @SubscribeMessage<keyof ClientToServerEvents>('clock:read')
  readClock(): number {
    return Date.now();
  }
}
