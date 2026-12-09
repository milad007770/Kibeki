
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*" }
});

app.use(express.static(path.join(__dirname, 'public')));

let waiting = null;

function removeFromQueue(socket) {
  if (waiting === socket) {
    waiting = null;
  }
}

function disconnectPartner(socket) {
  if (socket.partner) {
    const partner = socket.partner;
    socket.partner = null;
    partner.partner = null;
    partner.emit('partner-left');
  }
}

function matchUsers(socket) {
  if (waiting && waiting.connected && waiting !== socket) {
    const partner = waiting;
    waiting = null;

    socket.partner = partner;
    partner.partner = socket;

    socket.emit('matched');
    partner.emit('matched');
  } else {
    waiting = socket;
    socket.emit('status', 'در حال پیدا کردن غریبه...');
  }
}

io.on('connection', (socket) => {
  let started = false;
  let lastMessageAt = 0;

  socket.on('start', () => {
    if (started) return;

    started = true;
    matchUsers(socket);
  });

  socket.on('message', (msg) => {
    if (!socket.partner) return;
    if (typeof msg !== 'string') return;
    if (msg.length > 1000 || !msg.trim()) return;

    const now = Date.now();
    if (now - lastMessageAt < 500) return;

    lastMessageAt = now;
    socket.partner.emit('message', msg.trim());
  });

  socket.on('next', () => {
    removeFromQueue(socket);
    disconnectPartner(socket);

    started = true;
    matchUsers(socket);
  });

  socket.on('disconnect', () => {
    removeFromQueue(socket);
    disconnectPartner(socket);
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log('Kibeki server running on port', PORT);
});
