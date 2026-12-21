
import { validName, validCode, validChar } from './validation.js';

export class RoomManager {
  constructor() {
    this.rooms = new Map();
    this.byId = new Map();
  }

  newCode() {
    let code;
    do {
      code = String(100000 + Math.floor(Math.random() * 900000));
    } while (this.rooms.has(code));
    return code;
  }

  add(room, id, name, char) {
    room.players.set(id, {
      id,
      name,
      char: validChar(char) ? char : 'Steve',
      ready: false,
      cp: 0,
      done: false,
      last: null,
      spawn: { x: 0, y: 0, z: 0 },
      lastRubber: 0
    });

    this.byId.set(id, room);
    return { room };
  }

  create(id, data) {
    if (this.byId.has(id)) return { err: 'Already in a room' };
    if (!validName(data?.name)) {
      return { err: 'Nickname must be 3-16 letters, numbers or _' };
    }

    const room = {
      code: this.newCode(),
      host: id,
      cap: 4,
      diff: 'easy',
      map: 'sky',
      state: 'lobby',
      goAt: 0,
      board: [],
      players: new Map(),
      timers: []
    };

    this.rooms.set(room.code, room);
    return this.add(room, id, data.name, data.char);
  }

  join(id, data) {
    if (this.byId.has(id)) return { err: 'Already in a room' };
    if (!validName(data?.name)) return { err: 'Invalid nickname' };
    if (!validCode(data?.code)) return { err: 'Room code must be 6 digits' };

    const room = this.rooms.get(data.code);
    if (!room) return { err: 'Room not found' };
    if (room.state !== 'lobby') return { err: 'Game already started' };
    if (room.players.size >= room.cap) return { err: 'Room is full' };

    if ([...room.players.values()].some(
      player => player.name.toLowerCase() === data.name.toLowerCase()
    )) {
      return { err: 'Nickname already used in this room' };
    }

    return this.add(room, id, data.name, data.char);
  }

  of(id) {
    return this.byId.get(id);
  }

  leave(id) {
    const room = this.byId.get(id);
    if (!room) return null;

    this.byId.delete(id);
    room.players.delete(id);

    if (!room.players.size) {
      room.timers.forEach(clearTimeout);
      this.rooms.delete(room.code);
      return { room, empty: true };
    }

    if (room.host === id) {
      room.host = room.players.keys().next().value;
    }

    return { room, empty: false };
  }

  snapshot(room) {
    return {
      code: room.code,
      host: room.host,
      cap: room.cap,
      diff: room.diff,
      map: room.map,
      state: room.state,
      players: [...room.players.values()].map(player => ({
        id: player.id,
        name: player.name,
        char: player.char,
        ready: player.ready
      }))
    };
  }
}
