# AI Interview Monitor

Real-time AI-based employee monitoring system for interview environments. Uses computer vision to detect eye movements, hand gestures, and suspicious activities, streaming live video to an HR dashboard with automatic alerts.

## Features

- **Eye Movement Detection**: Tracks where the candidate is looking (left, right, up, down, center)
- **Hand Gesture Detection**: Monitors hand movements and identifies suspicious gestures
- **Real-time Alerts**: Automatic notifications to HR dashboard when suspicious activity is detected
- **Live Video Streaming**: Grid overlay helps HR understand focus direction
- **Cross-platform**: Works on desktop and mobile browsers (Android & iOS)
- **No Installation Required**: Candidates join via secure browser link
- **Mobile Optimized**: Uses front camera by default, responsive UI, efficient AI processing

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENT SIDE                          │
├─────────────────────────┬───────────────────────────────────┤
│      HR Dashboard       │         Worker Client            │
│   (React/Next.js)       │      (Mobile/Desktop Web)        │
│                         │                                  │
│  ┌─────────────────┐    │   ┌─────────────────────────────┐ │
│  │ Create Session  │    │   │ Camera Access (MediaPipe) │ │
│  │ Shareable Link  │    │   │ AI Detection (Face/Hands)│ │
│  │ Live Video Feed │    │   │ Grid Overlay              │ │
│  │ Alert Log       │    │   │ Real-time Streaming       │ │
│  │ Statistics      │    │   └─────────────────────────────┘ │
│  └─────────────────┘    │                                  │
└─────────────────────────┴───────────────────────────────────┘
                            │
                            ▼ Socket.io / WebRTC
┌─────────────────────────────────────────────────────────────┐
│                      SERVER (Node.js)                        │
│                                                              │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────┐ │
│  │ Room Management │  │ Real-time Comm  │  │ Alert Store │ │
│  └─────────────────┘  └─────────────────┘  └─────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

## Tech Stack

- **Frontend**: Next.js 14 (React 18), TypeScript, Tailwind CSS
- **Backend**: Node.js, Express, Socket.io
- **AI/Computer Vision**: MediaPipe (Face Mesh, Hands)
- **Real-time Communication**: Socket.io (WebSocket with polling fallback)
- **State Management**: React hooks

## Project Structure

```
AI-Interview-monitor/
├── client/                    # Next.js frontend
│   ├── app/
│   │   ├── page.tsx           # Landing page
│   │   ├── dashboard/         # HR Dashboard
│   │   ├── join/[roomId]/     # Worker join page
│   │   └── layout.tsx
│   ├── hooks/
│   │   ├── useAIDetection.ts  # MediaPipe AI detection
│   │   └── useSocket.ts       # Socket.io connection
│   └── package.json
├── server/                    # Node.js backend
│   ├── server.js              # Express + Socket.io server
│   └── package.json
└── package.json               # Root workspace config
```

## Quick Start

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd AI-Interview-monitor
```

2. Install dependencies:
```bash
npm run install:all
```

3. Configure environment variables:

Server (`server/.env`):
```env
PORT=5000
CLIENT_URL=http://localhost:3000
```

Client (`client/.env.local`):
```env
NEXT_PUBLIC_SERVER_URL=http://localhost:5000
```

4. Start development servers:
```bash
npm run dev
```

This starts:
- Server on http://localhost:5000
- Client on http://localhost:3000

## Usage

### For HR/Interviewers:

1. Navigate to http://localhost:3000/dashboard
2. Click "Create Session" to generate a unique room
3. Copy the shareable link
4. Share the link with the candidate
5. Monitor live video feed with real-time AI detection overlay
6. Receive alerts when suspicious activity is detected

### For Candidates:

1. Open the shared link on any device (desktop or mobile)
2. Allow camera access when prompted
3. The system automatically starts monitoring with AI detection
4. Grid overlay appears to help understand focus areas
5. All activity is streamed to HR in real-time

## Mobile Optimization

The system is specifically optimized for mobile devices:

- **Front Camera Default**: Uses selfie camera on mobile devices
- **Responsive UI**: Adapts to small screens
- **Lightweight AI**: MediaPipe with reduced model complexity on mobile
- **Network Adaptation**: Adjusts streaming quality based on connection
- **Lower Frame Rate**: Reduces processing on mobile networks
- **Battery Efficient**: Optimized to minimize battery drain

## AI Detection Details

### Eye Movement Tracking
- Uses MediaPipe Face Mesh (468 facial landmarks)
- Calculates gaze direction based on eye landmarks
- Detects: Left, Right, Up, Down, Center
- Triggers alerts for prolonged off-center looking

### Hand Movement Detection
- Uses MediaPipe Hands (21 landmarks per hand)
- Detects hand position relative to screen
- Identifies suspicious gestures (hands below screen, at edges)
- Tracks multiple hands
- Triggers alerts for unusual hand activity

### Suspicious Activity Scoring
- Composite scoring system:
  - Looking away from center: +1
  - Multiple hands detected: +2
  - Hands below screen: +1
  - Hands at screen edges: +1
  - Frequent looking away (>10 times in 5s): +2
- Alert triggered when score >= 3

## API Endpoints

### REST API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Server health check |
| POST | `/api/rooms` | Create new monitoring room |
| GET | `/api/rooms/:roomId` | Get room info |
| GET | `/api/rooms/:roomId/alerts` | Get room alerts |
| GET | `/api/rooms/:roomId/stats` | Get room statistics |

### Socket.io Events

**Client to Server:**
- `join-room`: Join a monitoring room
- `video-frame`: Send video frame to HR
- `detection-data`: Send AI detection results
- `screenshot`: Capture screenshot event
- `network-quality`: Report network quality

**Server to Client:**
- `worker-connected`: Worker joined room
- `worker-disconnected`: Worker left room
- `video-frame`: Receive video frame (HR)
- `detection-update`: Receive detection update (HR)
- `alert`: Receive alert notification

## Deployment

### Production Build

```bash
# Build client
cd client && npm run build

# Start production server
cd ../server && npm start
```

### Environment Variables for Production

Server:
```env
PORT=5000
NODE_ENV=production
CLIENT_URL=https://your-domain.com
```

Client:
```env
NEXT_PUBLIC_SERVER_URL=https://your-api-domain.com
```

### Platform-Specific Deployment

#### Heroku

```bash
# Server
heroku create ai-monitor-server
heroku config:set NODE_ENV=production
heroku config:set CLIENT_URL=https://your-client-domain.com
git subtree push --prefix server heroku main
```

#### Vercel (Client)

```bash
# Client
cd client
vercel --prod
```

#### Railway/Render

Use the provided `Dockerfile` or deploy directly from GitHub repository.

### HTTPS Requirement

Camera access requires HTTPS in production. Ensure your deployment provides SSL certificates.

## Security Considerations

1. **HTTPS Required**: Camera access blocked on HTTP (except localhost)
2. **Unique Room IDs**: UUID-based room identifiers (unguessable)
3. **CORS Protection**: Configured for specific client domains
4. **Rate Limiting**: API endpoints protected against abuse
5. **No Data Persistence**: Video streams are real-time only, no storage
6. **Privacy**: Candidates must explicitly grant camera permission

## Performance Optimization

### Mobile Optimizations
- MediaPipe model complexity: 0 (mobile) vs 1 (desktop)
- Detection confidence: 0.5 (mobile) vs 0.7 (desktop)
- Frame skipping: 2 frames (mobile) vs 1 frame (desktop)
- Streaming rate: 300ms interval (mobile) vs 150ms (desktop)
- JPEG quality: 0.5 (mobile) vs 0.7 (desktop)

### Network Adaptation
- Monitors transmission time
- Adjusts quality based on latency:
  - < 500ms: Good quality
  - 500-1000ms: Poor quality warning
  - > 1000ms: Bad quality, reduced frame rate

## Browser Compatibility

| Browser | Desktop | Mobile | Notes |
|---------|---------|--------|-------|
| Chrome | ✅ | ✅ | Full support |
| Firefox | ✅ | ✅ | Full support |
| Safari | ✅ | ✅ | iOS 14+ required |
| Edge | ✅ | ⚠️ | Limited mobile testing |
| Samsung Internet | - | ✅ | Android only |

## Troubleshooting

### Camera Not Working
1. Ensure HTTPS (or localhost)
2. Check browser permissions
3. Verify no other app is using camera
4. Try refreshing the page

### Connection Issues
1. Check server is running
2. Verify firewall settings
3. Ensure correct SERVER_URL in client env
4. Check CORS configuration

### AI Detection Not Working
1. Allow camera access first
2. Ensure good lighting
3. Face should be clearly visible
4. Check browser console for MediaPipe errors

## License

MIT License - See LICENSE file for details

## Support

For issues and feature requests, please use the GitHub issue tracker.
