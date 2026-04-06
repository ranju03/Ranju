'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { useSocket } from '@/hooks/useSocket';
import { useAIDetection, DetectionData } from '@/hooks/useAIDetection';

export default function JoinRoom() {
  const params = useParams();
  const roomId = params?.roomId as string;
  const [workerId] = useState(() => uuidv4());

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const [cameraPermission, setCameraPermission] = useState<boolean | null>(null);
  const [hasJoined, setHasJoined] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [detectionInfo, setDetectionInfo] = useState<DetectionData | null>(null);
  const [networkQuality, setNetworkQuality] = useState<'good' | 'poor' | 'bad'>('good');
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => {
      setIsMobile(/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const { on, off, emit, isConnected, joinRoom } = useSocket({
    roomId: roomId || '',
    role: 'worker',
    userId: workerId,
    onConnect: () => { setConnectionStatus('connected'); joinRoom(); },
    onDisconnect: () => setConnectionStatus('disconnected'),
    onError: () => setConnectionStatus('disconnected'),
  });

  const { isInitialized: isAIInitialized } = useAIDetection({
    videoRef,
    canvasRef,
    onDetection: (data) => {
      setDetectionInfo(data);
      if (data.suspiciousActivity) {
        emit('detection-data', {
          type: 'suspicious_activity',
          data: { eyeDirection: data.eyeDirection, handPresent: data.handPresent, message: `Suspicious: Looking ${data.eyeDirection}, hands: ${data.handPresent ? 'present' : 'none'}` },
          severity: 'high',
          timestamp: Date.now()
        });
      }
      if (data.eyeDirection !== 'center') {
        emit('detection-data', { type: 'eye_movement', data: { direction: data.eyeDirection }, severity: 'low', timestamp: Date.now() });
      }
      if (data.handPresent) {
        emit('detection-data', { type: 'hand_movement', data: { detected: true }, severity: 'low', timestamp: Date.now() });
      }
    },
    enabled: isCameraReady && hasJoined,
    isMobile,
  });

  useEffect(() => {
    const handleSessionEnded = () => {
      setSessionEnded(true);
      emit('worker-disconnect', { roomId });
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(t => t.stop());
      }
    };
    on('joined-room', () => console.log('Joined room'));
    on('session-ended', handleSessionEnded);
    return () => { off('joined-room'); off('session-ended', handleSessionEnded); };
  }, [on, off, emit]);

  useEffect(() => {
    const initCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: isMobile ? 640 : 1280 }, height: { ideal: isMobile ? 480 : 720 } },
          audio: false
        });
        if (videoRef.current) { 
          videoRef.current.srcObject = stream; 
          setCameraPermission(true); 
          
          // Wait for video to load
          videoRef.current.onloadedmetadata = () => {
            setIsCameraReady(true);
            console.log('Camera ready and video loaded');
          };
        }
      } catch (error) {
        console.error('Camera initialization error:', error);
        setCameraPermission(false); 
      }
    };
    if (roomId) initCamera();
    return () => {
      if (videoRef.current?.srcObject) {
        const s = videoRef.current.srcObject as MediaStream;
        s.getTracks().forEach(t => t.stop());
      }
    };
  }, [roomId, isMobile]);

  useEffect(() => {
    if (!isCameraReady || !isConnected || !hasJoined || sessionEnded || !isAIInitialized) return;
    emit('worker-ready', { roomId });

    const sendFrame = () => {
      if (canvasRef.current) {
        const frame = canvasRef.current.toDataURL('image/jpeg', isMobile ? 0.55 : 0.75);
        const t = Date.now();
        emit('video-frame', { frame, timestamp: t, metadata: detectionInfo });
        const delay = Date.now() - t;
        const q: 'good' | 'poor' | 'bad' = delay > 1000 ? 'bad' : delay > 500 ? 'poor' : 'good';
        setNetworkQuality(q);
        emit('network-quality', { quality: q });
      }
    };

    // ~30fps desktop, ~20fps mobile for smoother feed
    frameIntervalRef.current = setInterval(sendFrame, isMobile ? 50 : 33);
    setIsStreaming(true);
    return () => {
      if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);
      setIsStreaming(false);
    };
  }, [isCameraReady, isConnected, hasJoined, sessionEnded, isAIInitialized, emit, detectionInfo, isMobile, roomId]);

  const captureScreenshot = () => {
    if (canvasRef.current) emit('screenshot', { image: canvasRef.current.toDataURL('image/jpeg'), reason: 'Manual capture' });
  };

  /* ── Pages ── */
  if (!roomId) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-base)' }}>
      <div className="dark-card p-8 text-center max-w-sm">
        <p className="text-2xl mb-2">❌</p>
        <h1 className="text-xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Invalid Room</h1>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>No valid room ID in this link.</p>
      </div>
    </div>
  );

  if (cameraPermission === false) return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--bg-base)' }}>
      <div className="dark-card p-8 max-w-sm w-full text-center animate-fade-in">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
          style={{ background: 'rgba(239,68,68,0.1)', border: '2px solid rgba(239,68,68,0.3)' }}>
          <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            <line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" strokeWidth="2" />
          </svg>
        </div>
        <h1 className="text-xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Camera Access Required</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
          This interview requires camera access. Please allow camera permissions and reload.
        </p>
        <button onClick={() => window.location.reload()} className="btn-primary w-full py-2.5">
          Reload & Allow Camera
        </button>
      </div>
    </div>
  );

  if (sessionEnded) return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--bg-base)' }}>
      <div className="dark-card p-10 max-w-sm w-full text-center animate-fade-in">
        <div className="text-5xl mb-4 animate-float">🎉</div>
        <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Session Complete</h1>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          The HR has ended this session. Thank you for your time! You can safely close this tab.
        </p>
      </div>
    </div>
  );

  const connColor = connectionStatus === 'connected' ? '#10b981' : connectionStatus === 'connecting' ? '#f59e0b' : '#ef4444';
  const netColor = networkQuality === 'good' ? '#10b981' : networkQuality === 'poor' ? '#f59e0b' : '#ef4444';

  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <div className="relative h-screen overflow-hidden">

        {/* ── Full-screen video ── */}
        <video
          ref={videoRef}
          autoPlay playsInline muted
          className="absolute inset-0 w-full h-full object-cover"
          style={{ 
            transform: 'scaleX(-1)', 
            willChange: 'contents',
            display: isCameraReady ? 'block' : 'none'
          }}
        />
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-0 pointer-events-none" />

        {/* grid overlay */}
        <div className="grid-overlay pointer-events-none opacity-30" />

        {/* Scanline */}
        {isStreaming && <div className="scanline-overlay" />}

        {/* ── Top HUD Bar ── */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-20">
          {/* Connection */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md"
            style={{ background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <span className="w-2 h-2 rounded-full" style={{ background: connColor, boxShadow: `0 0 8px ${connColor}` }} />
            <span className="text-xs font-medium text-white">
              {connectionStatus === 'connected' ? 'Connected to HR' : connectionStatus === 'connecting' ? 'Connecting...' : 'Disconnected'}
            </span>
          </div>

          {/* Right status */}
          <div className="flex items-center gap-2">
            {isStreaming && (
              <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider text-white"
                style={{ background: 'rgba(239,68,68,0.85)', backdropFilter: 'blur(8px)' }}>
                ● LIVE
              </span>
            )}
            <div className="px-2 py-1 rounded-full backdrop-blur-md flex items-center gap-1"
              style={{ background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.1)' }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: netColor }} />
              <span className="text-[10px] font-medium capitalize" style={{ color: netColor }}>
                {networkQuality}
              </span>
            </div>
          </div>
        </div>

        {/* ── Room ID watermark ── */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20">
          <div className="px-3 py-1 rounded-full backdrop-blur-md"
            style={{ background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <p className="text-[10px] font-mono tracking-widest" style={{ color: 'rgba(255,255,255,0.4)' }}>
              ROOM · {roomId}
            </p>
          </div>
        </div>

        {/* ── AI Detection info (bottom) ── */}
        {detectionInfo && hasJoined && (
          <div className="absolute bottom-20 left-4 right-4 z-20 animate-slide-up">
            <div className="flex items-center justify-center gap-4 px-4 py-2 rounded-full backdrop-blur-md"
              style={{ background: 'rgba(0,0,0,0.65)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <span className="text-[11px] text-white/60">
                Gaze: <strong className="text-white">{detectionInfo.eyeDirection}</strong>
              </span>
              <span className="w-px h-3 bg-white/20" />
              <span className="text-[11px] text-white/60">
                Hands: <strong className={detectionInfo.handPresent ? 'text-amber-400' : 'text-white'}>
                  {detectionInfo.handPresent ? 'Detected' : 'None'}
                </strong>
              </span>
              <span className="w-px h-3 bg-white/20" />
              <span className="text-[11px] text-white/60">
                Conf: <strong className="text-white">{Math.round((detectionInfo.confidence || 0) * 100)}%</strong>
              </span>
            </div>
          </div>
        )}

        {/* ── Bottom Action Bar ── */}
        <div className="absolute bottom-5 left-0 right-0 flex items-center justify-center gap-4 z-20">
          <button onClick={captureScreenshot}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold backdrop-blur-md transition-all hover:scale-105 active:scale-95"
            style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)', color: 'white' }}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Capture ID
          </button>
        </div>

        {/* ── Join Modal Overlay ── */}
        {!hasJoined && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center p-4 backdrop-blur-md"
            style={{ background: 'rgba(10,11,15,0.85)' }}>
            <div className="dark-card p-8 max-w-sm w-full text-center animate-slide-up"
              style={{ boxShadow: 'var(--shadow-lg), 0 0 60px rgba(99,102,241,0.12)' }}>

              {/* Logo */}
              <div className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center animate-float"
                style={{ background: 'linear-gradient(135deg, var(--primary), var(--accent))', boxShadow: 'var(--shadow-glow)' }}>
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </div>

              <h1 className="text-xl font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                {isCameraReady ? 'Camera Ready' : 'Setting Up...'}
              </h1>
              <p className="text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>
                AI Interview Monitor Session
              </p>
              <div className="text-xs font-mono mb-6 px-3 py-1.5 rounded-lg inline-block"
                style={{ background: 'rgba(99,102,241,0.1)', color: 'var(--primary-light)', border: '1px solid rgba(99,102,241,0.2)' }}>
                Room: {roomId}
              </div>

              {/* Checklist */}
              <div className="space-y-2 mb-6 text-left">
                {[
                  { label: 'Camera access', done: isCameraReady },
                  { label: 'Server connection', done: connectionStatus === 'connected' },
                  { label: 'AI detection engine', done: false },
                ].map(item => (
                  <div key={item.label} className="flex items-center gap-3 px-3 py-2 rounded-lg"
                    style={{ background: 'rgba(255,255,255,0.04)' }}>
                    <span className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] ${
                      item.done ? 'bg-emerald-500' : 'bg-zinc-700'
                    }`}>
                      {item.done ? '✓' : ''}
                    </span>
                    <span className="text-xs" style={{ color: item.done ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>

              <button
                onClick={() => setHasJoined(true)}
                disabled={!isCameraReady || connectionStatus !== 'connected'}
                className="btn-primary w-full py-3 text-base disabled:opacity-40"
              >
                Join Session →
              </button>

              <p className="text-[10px] mt-4" style={{ color: 'var(--text-muted)' }}>
                Your video will be streamed securely to the interviewer.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
