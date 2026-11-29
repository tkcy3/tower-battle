// tb-relay: a tiny message relay for たわーばとる net games (works on any network, mobile included).
// One Durable Object per room number. The host and the guest each keep a WebSocket to it, and whatever
// one side sends is passed to the other. Runs on the Cloudflare Workers Free plan: no card needed, and
// if a free daily limit is ever reached it simply stops working until the next day (it is never billed).
import { DurableObject } from 'cloudflare:workers';

const ALLOWED = [/^https:\/\/tkcy3\.github\.io$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/room\/([0-9A-Za-z_-]{1,40})$/);
    if (!m) return new Response('tb-relay ok', { status: 200 });
    const origin = req.headers.get('Origin') || '';
    if (!ALLOWED.some((r) => r.test(origin))) return new Response('forbidden', { status: 403 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    const stub = env.ROOM.get(env.ROOM.idFromName(m[1]));
    return stub.fetch(req);
  },
};

// a room: at most one host and one guest. A player is known by a random id kept on the phone, so the same
// player coming back (after a dropped line or a reload) takes their seat again; a third person is turned away.
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // answer the browsers' keep-alive "ping" text without waking the object up
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"_ping"}', '{"t":"_pong"}'));
  }

  seat(role) {
    return this.ctx.getWebSockets(role).filter((w) => w.readyState === WebSocket.OPEN);
  }

  async fetch(req) {
    const url = new URL(req.url);
    const role = url.searchParams.get('role') === 'host' ? 'host' : 'guest';
    const id = (url.searchParams.get('id') || '').slice(0, 40);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const taken = this.seat(role).filter((w) => (w.deserializeAttachment() || {}).id !== id);
    this.ctx.acceptWebSocket(server, [role]);
    server.serializeAttachment({ role, id });
    if (taken.length) {
      // the seat belongs to someone else: a host picks another room number, a guest is told the room is full
      server.send(JSON.stringify({ t: role === 'host' ? '_busy' : 'full' }));
      server.close(4001, 'taken');
      return new Response(null, { status: 101, webSocket: client });
    }
    // the same player again: the new line replaces the old one
    for (const w of this.ctx.getWebSockets(role)) if (w !== server) { try { w.close(4000, 'replaced'); } catch (e) {} }
    const other = role === 'host' ? 'guest' : 'host';
    const there = this.seat(other).length > 0;
    server.send(JSON.stringify({ t: '_hello', peer: there }));
    if (there) for (const w of this.seat(other)) w.send(JSON.stringify({ t: '_peer', on: true }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, msg) {
    const me = (ws.deserializeAttachment() || {}).role;
    if (!me) return;
    const other = me === 'host' ? 'guest' : 'host';
    for (const w of this.seat(other)) { try { w.send(msg); } catch (e) {} }
  }

  async webSocketClose(ws, code) {
    this.left(ws, code);
  }

  async webSocketError(ws) {
    this.left(ws, 1011);
  }

  left(ws, code) {
    const me = (ws.deserializeAttachment() || {}).role;
    if (!me || code === 4000 || code === 4001) return;   // replaced by the same player, or turned away
    if (this.seat(me).some((w) => w !== ws)) return;
    const other = me === 'host' ? 'guest' : 'host';
    for (const w of this.seat(other)) { try { w.send(JSON.stringify({ t: '_peer', on: false })); } catch (e) {} }
  }
}
