require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const { getQuestions, getRandomQuestions, getInterviewSet, searchQuestions, getCategories } = require('./data/hrQuestions');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: ["http://localhost:3000", "http://10.13.153.245:3000", "http://127.0.0.1:3000"],
    methods: ["GET", "POST"],
    credentials: true
  },
  transports: ['websocket', 'polling'],
  pingTimeout: 60000,
  pingInterval: 25000,
  upgradeTimeout: 30000,
  maxHttpBufferSize: 1e8
});

const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(cors({
  origin: ["http://localhost:3000", "http://10.13.153.245:3000", "http://127.0.0.1:3000"],
  credentials: true
}));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100
});
app.use(limiter);

app.use(express.json({ limit: '10mb' }));

const rooms = new Map();
const alerts = new Map();

function createRoom(hrId) {
  const roomId = uuidv4().slice(0, 8);
  const room = {
    id: roomId,
    hrId: hrId,
    workerId: null,
    createdAt: new Date(),
    status: 'waiting',
    detectionData: {
      eyeMovements: [],
      handMovements: [],
      suspiciousActivity: []
    }
  };
  rooms.set(roomId, room);
  alerts.set(roomId, []);
  return room;
}

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.post('/api/rooms', (req, res) => {
  const { hrId } = req.body;
  if (!hrId) {
    return res.status(400).json({ error: 'HR ID is required' });
  }
  const room = createRoom(hrId);
  res.json({
    roomId: room.id,
    shareableLink: `${process.env.CLIENT_URL || 'http://localhost:3000'}/join/${room.id}`,
    status: room.status
  });
});

app.get('/api/rooms/:roomId', (req, res) => {
  const { roomId } = req.params;
  const room = rooms.get(roomId);
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }
  res.json({
    id: room.id,
    status: room.status,
    hasWorker: !!room.workerId,
    createdAt: room.createdAt
  });
});

app.get('/api/rooms/:roomId/alerts', (req, res) => {
  const { roomId } = req.params;
  const roomAlerts = alerts.get(roomId) || [];
  res.json(roomAlerts);
});

app.get('/api/rooms/:roomId/stats', (req, res) => {
  const { roomId } = req.params;
  const room = rooms.get(roomId);
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }
  const roomAlerts = alerts.get(roomId) || [];
  res.json({
    totalAlerts: roomAlerts.length,
    suspiciousEvents: room.detectionData.suspiciousActivity.length,
    eyeMovements: room.detectionData.eyeMovements.length,
    handMovements: room.detectionData.handMovements.length,
    duration: room.createdAt ? Math.floor((Date.now() - room.createdAt) / 1000) : 0
  });
});

// HR Interview Questions API Endpoints
app.get('/api/questions/categories', (req, res) => {
  res.json(getCategories());
});

app.get('/api/questions', (req, res) => {
  const { category, difficulty, count, random, search } = req.query;
  
  if (search) {
    return res.json(searchQuestions(search));
  }
  
  if (random === 'true') {
    const num = parseInt(count) || 5;
    return res.json(getRandomQuestions(num, category, difficulty));
  }
  
  res.json(getQuestions(category, difficulty));
});

app.get('/api/questions/random', (req, res) => {
  const { count, category, difficulty } = req.query;
  const num = parseInt(count) || 5;
  res.json(getRandomQuestions(num, category, difficulty));
});

app.get('/api/questions/interview-set', (req, res) => {
  const { count } = req.query;
  const num = parseInt(count) || 10;
  res.json(getInterviewSet(num));
});

app.get('/api/questions/search', (req, res) => {
  const { q } = req.query;
  if (!q) {
    return res.status(400).json({ error: 'Search query required' });
  }
  res.json(searchQuestions(q));
});

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('join-room', ({ roomId, role, userId }) => {
    const room = rooms.get(roomId);
    if (!room) {
      socket.emit('error', { message: 'Room not found' });
      return;
    }

    socket.join(roomId);
    socket.roomId = roomId;
    socket.role = role;
    socket.userId = userId;

    if (role === 'worker') {
      room.workerId = socket.id;
      room.status = 'active';
      socket.to(roomId).emit('worker-connected', { socketId: socket.id });
    } else if (role === 'hr') {
      socket.to(roomId).emit('hr-connected', { socketId: socket.id });
    }

    socket.emit('joined-room', { roomId, role });
    io.to(roomId).emit('room-status', { status: room.status, participants: getRoomParticipants(roomId) });
  });

  socket.on('video-frame', ({ roomId, frame, timestamp, metadata }) => {
    socket.to(roomId).emit('video-frame', {
      frame,
      timestamp,
      metadata,
      from: socket.id
    });
  });

  socket.on('detection-data', ({ roomId, type, data, severity, timestamp }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    const detectionEvent = {
      id: uuidv4(),
      type,
      data,
      severity,
      timestamp: timestamp || Date.now()
    };

    if (type === 'eye_movement') {
      room.detectionData.eyeMovements.push(detectionEvent);
    } else if (type === 'hand_movement') {
      room.detectionData.handMovements.push(detectionEvent);
    } else if (type === 'suspicious_activity') {
      room.detectionData.suspiciousActivity.push(detectionEvent);
      
      const alert = {
        id: uuidv4(),
        type: 'suspicious_activity',
        severity,
        message: data.message || 'Suspicious activity detected',
        timestamp: Date.now(),
        details: data
      };
      
      const roomAlerts = alerts.get(roomId) || [];
      roomAlerts.push(alert);
      alerts.set(roomId, roomAlerts);

      io.to(roomId).emit('alert', alert);
    }

    socket.to(roomId).emit('detection-update', detectionEvent);
  });

  socket.on('screenshot', ({ roomId, image, reason }) => {
    const alert = {
      id: uuidv4(),
      type: 'screenshot',
      severity: 'medium',
      message: `Screenshot captured: ${reason}`,
      timestamp: Date.now(),
      image: image.slice(0, 100) + '...'
    };
    
    const roomAlerts = alerts.get(roomId) || [];
    roomAlerts.push(alert);
    alerts.set(roomId, roomAlerts);

    io.to(roomId).emit('alert', alert);
  });

  socket.on('network-quality', ({ roomId, quality }) => {
    socket.to(roomId).emit('network-quality', { quality, from: socket.id });
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
    if (socket.roomId) {
      const room = rooms.get(socket.roomId);
      if (room && socket.role === 'worker') {
        room.workerId = null;
        room.status = 'waiting';
        io.to(socket.roomId).emit('worker-disconnected');
      }
      socket.leave(socket.roomId);
    }
  });
});

function getRoomParticipants(roomId) {
  const room = io.sockets.adapter.rooms.get(roomId);
  if (!room) return [];
  return Array.from(room).map(socketId => {
    const socket = io.sockets.sockets.get(socketId);
    return socket ? { id: socket.id, role: socket.role } : null;
  }).filter(Boolean);
}

setInterval(() => {
  const maxAge = 24 * 60 * 60 * 1000;
  const now = Date.now();
  for (const [roomId, room] of rooms) {
    if (now - room.createdAt > maxAge && room.status === 'waiting') {
      rooms.delete(roomId);
      alerts.delete(roomId);
    }
  }
}, 60 * 60 * 1000);

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = { app, server, io };
