
import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { RoomManager } from './rooms.js';
import { GameManager } from './gameManager.js';
import {
  validName, validCode, validChar, validMap, validDiff
} from './validation.js';

const app = express();
const httpServer = createServer(app);

const origins = (process.env.CORS_ORIGIN || '*')
  .split(',')
  .map(v => v.trim());

const io = new Server(httpServer, {
  cors: {
    origin: origins.includes('*') ? '*' : origins,
    methods: ['GET', 'POST']
  }
});

const rooms = new RoomManager();
const game = new GameManager(io, rooms);

app.get('/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.rooms.size });
});

app.get('/', (_req, res) => {
  res.send('ZYNEX CRAFT server is running!');
});

app.use(express.static(new URL('../client', import.meta.url).pathname));

function sendRoom(room) {
  if (!room) return;
  io.to(room.code).emit('room', rooms.snapshot(room));
}

function leavePlayer(socket) {
  const room = rooms.of(socket.id);
  if (!room) return;

  const result = rooms.leave(socket.id);
  socket.leave(room.code);

  if (result?.empty) return;

  io.to(room.code).emit('gone', {
    id: socket.id,
    host: room.host
  });

  sendRoom(room);
  game.onLeave?.(socket.id, room);
}

io.on('connection', socket => {
  socket.emit('sync', Date.now());

  socket.on('create', (data = {}, ack = () => {}) => {
    if (!validName(data.name) || !validChar(data.char)) {
      return ack({ ok: false, error: 'Nickname yoki character noto‘g‘ri' });
    }

    const result = rooms.create(socket.id, data);
    if (result.err) return ack({ ok: false, error: result.err });

    socket.join(result.room.code);
    sendRoom(result.room);
    ack({ ok: true, room: rooms.snapshot(result.room) });
  });

  socket.on('join', (data = {}, ack = () => {}) => {
    if (!validName(data.name) || !validCode(data.code) || !validChar(data.char)) {
      return ack({ ok: false, error: 'Ma’lumotlar noto‘g‘ri' });
    }

    const result = rooms.join(socket.id, data);
    if (result.err) return ack({ ok: false, error: result.err });

    socket.join(result.room.code);
    sendRoom(result.room);
    ack({ ok: true, room: rooms.snapshot(result.room) });
  });

  socket.on('char', (char, ack = () => {}) => {
    const room = rooms.of(socket.id);
    const player = room?.players.get(socket.id);

    if (!player || room.state !== 'lobby' || !validChar(char)) {
      return ack({ ok: false });
    }

    player.char = char;
    sendRoom(room);
    ack({ ok: true });
  });

  socket.on('ready', (value, ack = () => {}) => {
    const room = rooms.of(socket.id);
    const player = room?.players.get(socket.id);

    if (!player || room.state !== 'lobby') return ack({ ok: false });

    player.ready = Boolean(value);
    sendRoom(room);
    ack({ ok: true });
  });

  socket.on('config', (data = {}, ack = () => {}) => {
    const room = rooms.of(socket.id);

    if (!room || room.host !== socket.id || room.state !== 'lobby') {
      return ack({ ok: false });
    }

    if (validMap(data.map)) room.map = data.map;
    if (validDiff(data.diff)) room.diff = data.diff;

    for (const player of room.players.values()) player.ready = false;

    sendRoom(room);
    ack({ ok: true });
  });

  socket.on('start', (_data, ack = () => {}) => {
    const room = rooms.of(socket.id);
    if (!room) return ack({ ok: false, error: 'Room topilmadi' });

    const error = game.startError(room, socket.id);
    if (error) return ack({ ok: false, error });

    game.start(room);
    ack({ ok: true });
  });

  socket.on('st', data => {
    const room = rooms.of(socket.id);
    if (room) game.relay(room, socket.id, data);
  });

  socket.on('lobby', (_data, ack = () => {}) => {
    const room = rooms.of(socket.id);
    if (!room || room.host !== socket.id) return ack({ ok: false });

    game.reset(room);
    sendRoom(room);
    ack({ ok: true });
  });

  socket.on('leave', () => leavePlayer(socket));
  socket.on('disconnect', () => leavePlayer(socket));
});

const PORT = Number(process.env.PORT) || 3000;

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`ZYNEX CRAFT server listening on ${PORT}`);
});
