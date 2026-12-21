
import { buildMap } from '../client/js/maps.js';
import { num } from './validation.js';

export class GameManager {
  constructor(io, rooms) {
    this.io = io;
    this.rooms = rooms;
  }

  startError(room, playerId) {
    if (room.host !== playerId) return 'Faqat xona egasi boshlashi mumkin';
    if (room.state !== 'lobby') return 'O‘yin allaqachon boshlangan';
    if (room.players.size < 2) return 'Kamida 2 o‘yinchi kerak';

    for (const player of room.players.values()) {
      if (!player.ready) return 'Barcha o‘yinchilar tayyor bo‘lishi kerak';
    }

    return null;
  }

  start(room) {
    const map = buildMap(room.map, room.diff);
    const now = Date.now();

    room.state = 'countdown';
    room.goAt = now + 4000;
    room.board = [];

    for (const player of room.players.values()) {
      player.cp = 0;
      player.done = false;
      player.last = null;
      player.spawn = { x: 0, y: 0, z: 0 };
    }

    this.io.to(room.code).emit('start', {
      map: room.map,
      diff: room.diff,
      goAt: room.goAt,
      cps: map.cps
    });

    const timer = setTimeout(() => {
      if (room.state !== 'countdown') return;
      room.state = 'racing';
      this.io.to(room.code).emit('race');
    }, 4000);

    room.timers.push(timer);

    const endTimer = setTimeout(() => {
      if (room.state !== 'racing') return;

      for (const player of room.players.values()) {
        if (!player.done) {
          player.done = true;
          room.board.push({
            id: player.id,
            name: player.name,
            time: null,
            status: 'DNF'
          });
        }
      }

      this.finish(room);
    }, 10 * 60 * 1000);

    room.timers.push(endTimer);
  }

  relay(room, id, data = {}) {
    if (room.state !== 'racing') return;

    const player = room.players.get(id);
    if (!player || player.done) return;

    const { x, y, z, r } = data;

    if (![x, y, z, r].every(num)) return;

    const now = Date.now();
    const current = { x, y, z, r };

    if (player.last) {
      const elapsed = Math.max(0.016, (now - player.last.time) / 1000);
      const distance = Math.hypot(
        x - player.last.x,
        y - player.last.y,
        z - player.last.z
      );

      if (distance / elapsed > 35) return;
    }

    player.last = { ...current, time: now };

    this.io.to(room.code).except(id).emit('st', {
      id,
      ...current
    });

    const map = buildMap(room.map, room.diff);
    const checkpoint = map.cps[player.cp];

    if (
      checkpoint &&
      Math.abs(x - checkpoint.x) < checkpoint.w / 2 + 1.5 &&
      Math.abs(z - checkpoint.z) < 3 &&
      Math.abs(y - checkpoint.y) < 2
    ) {
      player.cp++;
      player.spawn = {
        x: checkpoint.x,
        y: checkpoint.y,
        z: checkpoint.z
      };

      this.io.to(id).emit('cp', {
        index: player.cp,
        spawn: player.spawn
      });
    }

    const finish = map.finish;

    if (
      Math.abs(x - finish.x) < finish.w / 2 + 2 &&
      Math.abs(z - finish.z) < finish.d / 2 + 2 &&
      Math.abs(y - finish.y) < 3
    ) {
      player.done = true;

      const time = now - room.goAt;
      room.board.push({
        id,
        name: player.name,
        time,
        status: 'FINISHED'
      });

      this.io.to(room.code).emit('finish', {
        id,
        name: player.name,
        time
      });

      this.checkEnd(room);
    }
  }

  checkEnd(room) {
    if ([...room.players.values()].every(player => player.done)) {
      this.finish(room);
    }
  }

  finish(room) {
    if (room.state === 'results') return;

    room.state = 'results';

    room.board.sort((a, b) => {
      if (a.time == null) return 1;
      if (b.time == null) return -1;
      return a.time - b.time;
    });

    this.io.to(room.code).emit('board', room.board);
    this.io.to(room.code).emit('results', room.board);
  }

  reset(room) {
    room.timers.forEach(clearTimeout);
    room.timers = [];
    room.state = 'lobby';
    room.goAt = 0;
    room.board = [];

    for (const player of room.players.values()) {
      player.ready = false;
      player.cp = 0;
      player.done = false;
      player.last = null;
      player.spawn = { x: 0, y: 0, z: 0 };
    }

    this.io.to(room.code).emit('tolobby');
  }

  onLeave(id, room) {
    if (!room) return;

    if (room.state === 'racing') {
      const player = room.players.get(id);

      if (player && !player.done) {
        player.done = true;
        this.checkEnd(room);
      }
    }
  }
}
