
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const geoip = require('geoip-lite');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

app.use(express.static(path.join(__dirname, 'public')));

let waiting = null;

io.on('connection', (socket) => {
  const country = socket.handshake.headers['cf-ipcountry'];

  if (country && country !== 'IR') {
    socket.emit('error', 'فقط از داخل ایران قابل دسترسی است');
    socket.disconnect(true);
    return;
  }

  console.log('کاربر وصل شد');

  if (waiting === null) {
    waiting = socket;
    socket.emit('status', 'در حال پیدا کردن غریبه...');
  } else {
    const partner = waiting;
    waiting = null;

    socket.partner = partner;
    partner.partner = socket;

    socket.emit('matched');
    partner.emit('matched');
  }

  socket.on('message', (msg) => {
    if (socket.partner) {
      socket.partner.emit('message', msg);
    }
  });

  socket.on('next', () => {
    if (socket.partner) {
      socket.partner.emit('partner-left');
      socket.partner.partner = null;
    }
    socket.partner = null;

    if (waiting === null) {
      waiting = socket;
      socket.emit('status', 'در حال پیدا کردن نفر جدید...');
    } else {
      const partner = waiting;
      waiting = null;
      socket.partner = partner;
      partner.partner = socket;
      socket.emit('matched');
      partner.emit('matched');
    }
  });

  socket.on('disconnect', () => {
    if (waiting === socket) waiting = null;
    if (socket.partner) {
      socket.partner.emit('partner-left');
      socket.partner.partner = null;
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('سرور روی پورت', PORT, 'راه‌اندازی شد');
});
