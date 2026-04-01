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
  cors: { origin: (origin, callback) => callback(null, true), methods: ["GET", "POST"], credentials: true },
  transports: ['websocket', 'polling']
});

const PORT = process.env.PORT || 5000;
app.use(helmet());
app.use(cors({ origin: (origin, callback) => callback(null, true), credentials: true }));
app.use(express.json({ limit: '10mb' }));

const rooms = new Map();
const alerts = new Map();

function createRoom(hrId) {
  const roomId = uuidv4().slice(0, 8);
  const room = { id: roomId, hrId, workerId: null, createdAt: new Date(), status: 'waiting', detectionData: { eyeMovements: [], handMovements: [], suspiciousActivity: [] } };
  rooms.set(roomId, room);
  alerts.set(roomId, []);
  return room;
}

app.post('/api/rooms', (req, res) => {
  const { hrId } = req.body;
  if (!hrId) return res.status(400).json({ error: 'HR ID is required' });
  const room = createRoom(hrId);
  res.json({ roomId: room.id, shareableLink: `${process.env.CLIENT_URL || 'http://localhost:3000'}/candidate.html?roomId=${room.id}`, status: room.status });
});

app.get('/api/rooms/:roomId/stats', (req, res) => {
  const { roomId } = req.params;
  const room = rooms.get(roomId);
  if (!room) return res.status(404).json({ error: 'Room not found' });
  const roomAlerts = alerts.get(roomId) || [];
  res.json({ totalAlerts: roomAlerts.length, suspiciousEvents: room.detectionData.suspiciousActivity.length, eyeMovements: room.detectionData.eyeMovements.length, handMovements: room.detectionData.handMovements.length, duration: room.createdAt ? Math.floor((Date.now() - room.createdAt) / 1000) : 0 });
});

// ── GET Proctored Report ──
app.get('/api/rooms/:roomId/report', (req, res) => {
  const { roomId } = req.params;
  const room = rooms.get(roomId);
  if (!room) return res.status(404).send('Report not found');
  const roomAlerts = alerts.get(roomId) || [];
  let report = `AI INTERVIEW MONITOR - PROCTORING REPORT\n`;
  report += `==========================================\n`;
  report += `Room ID: ${roomId}\n`;
  report += `Date: ${room.createdAt.toLocaleString()}\n`;
  report += `Report Status: Generated\n`;
  report += `------------------------------------------\n\n`;
  report += `BEHAVIOR ANALYSIS LOG:\n`;
  if (roomAlerts.length === 0) report += `No suspicious activity detected. All clear.\n`;
  else roomAlerts.forEach((a, i) => {
    report += `[${i+1}] ${new Date(a.timestamp).toLocaleTimeString()} - SEVERITY: ${a.severity.toUpperCase()}\n`;
    report += `    ISSUE: ${a.message}\n\n`;
  });
  report += `\n==========================================\n`;
  report += `End of Report\n`;
  res.setHeader('Content-Type', 'text/plain');
  res.setHeader('Content-Disposition', `attachment; filename=report_${roomId}.txt`);
  res.send(report);
});

app.get('/api/questions', (req, res) => {
  const { category, difficulty, count } = req.query;
  res.json(getRandomQuestions(parseInt(count) || 10, category, difficulty));
});

app.get('/api/questions/categories', (req, res) => {
  res.json(getCategories());
});

io.on('connection', (socket) => {
  socket.on('join-room', ({ roomId, role, userId }) => {
    const room = rooms.get(roomId);
    if (!room) return;
    socket.join(roomId); socket.roomId = roomId; socket.role = role; socket.userId = userId;
    if (role === 'worker') { room.workerId = socket.id; room.status = 'active'; socket.to(roomId).emit('worker-connected', { socketId: socket.id }); }
    else if (role === 'hr' && room.workerId) { socket.emit('worker-connected', { socketId: room.workerId }); }
    socket.emit('joined-room', { roomId, role });
  });

  socket.on('worker-ready', ({ roomId }) => socket.to(roomId).emit('worker-connected', { socketId: socket.id }));
  socket.on('webrtc-offer', ({ roomId, sdp }) => socket.to(roomId).emit('webrtc-offer', { sdp, from: socket.id }));
  socket.on('webrtc-answer', ({ roomId, sdp }) => socket.to(roomId).emit('webrtc-answer', { sdp, from: socket.id }));
  socket.on('webrtc-ice-candidate', ({ roomId, candidate }) => socket.to(roomId).emit('webrtc-ice-candidate', { candidate, from: socket.id }));
  socket.on('screen-offer', ({ roomId, sdp }) => socket.to(roomId).emit('screen-offer', { sdp, from: socket.id }));
  socket.on('screen-answer', ({ roomId, sdp }) => socket.to(roomId).emit('screen-answer', { sdp, from: socket.id }));
  socket.on('screen-ice-candidate', ({ roomId, candidate }) => socket.to(roomId).emit('screen-ice-candidate', { candidate, from: socket.id }));
  socket.on('hr-ready-for-webrtc', ({ roomId }) => socket.to(roomId).emit('hr-ready-for-webrtc'));
  socket.on('video-frame', ({ roomId, frame, metadata }) => socket.to(roomId).emit('video-frame', { frame, metadata, from: socket.id }));

  socket.on('detection-data', ({ roomId, data, severity, timestamp }) => {
    const room = rooms.get(roomId);
    if (!room) return;
    const alert = { id: uuidv4(), severity: severity || 'high', message: data.message || 'Suspicious behavior detected', timestamp: timestamp || Date.now() };
    const roomAlerts = alerts.get(roomId) || []; roomAlerts.push(alert); alerts.set(roomId, roomAlerts);
    io.to(roomId).emit('alert', alert);
  });

  socket.on('disconnect', () => {
    if (socket.roomId) {
      const room = rooms.get(socket.roomId);
      if (room && socket.role === 'worker') { room.workerId = null; room.status = 'waiting'; io.to(socket.roomId).emit('worker-disconnected'); }
    }
  });
});

server.listen(PORT, () => {
  console.log(`🚀 SERVER RUNNING ON PORT ${PORT}`);
});
