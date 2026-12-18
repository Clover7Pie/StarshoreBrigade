import { DurableObject } from 'cloudflare:workers';
import { lobbyResponse, RoomDirectory } from './rooms';

// 所有房間放在同一個 Durable Object，由它的 SQLite 儲存。
export class Lobby extends DurableObject {
  private rooms: RoomDirectory;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never);
    this.rooms = new RoomDirectory(ctx.storage.sql);
  }

  list(ids: string[]) { return this.rooms.list(ids); }
  peer(id: string) { return this.rooms.peer(id); }
  write(room: Parameters<RoomDirectory['write']>[0]) { return this.rooms.write(room); }
}

export default {
  fetch(request: Request, env: { LOBBY: DurableObjectNamespace<Lobby> }) {
    return lobbyResponse(request, env.LOBBY.getByName('public-lobby'));
  },
};
