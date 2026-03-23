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
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [lastAlert, setLastAlert] = useState<string | null>(null);
  const [detectionInfo, setDetectionInfo] = useState<DetectionData | null>(null);
  const [networkQuality, setNetworkQuality] = useState<'good' | 'poor' | 'bad'>('good');
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsMobile(isMobileDevice || window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const socket = useSocket({
    roomId: roomId || '',
    role: 'worker',
    userId: workerId,
    onConnect: () => {
      setConnectionStatus('connected');
      socket.joinRoom();
    },
    onDisconnect: () => {
      setConnectionStatus('disconnected');
    },
    onError: () => {
      setConnectionStatus('disconnected');
    }
  });

  useEffect(() => {
    socket.on('joined-room', () => {
      console.log('Successfully joined room');
    });

    return () => {
      socket.off('joined-room');
    };
  }, [socket]);

  useEffect(() => {
    const initCamera = async () => {
      try {
        const constraints = {
          video: {
            facingMode: isMobile ? 'user' : 'environment',
            width: isMobile ? { ideal: 640 } : { ideal: 1280 },
            height: isMobile ? { ideal: 480 } : { ideal: 720 }
          },
          audio: false
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCameraPermission(true);
          setIsCameraReady(true);
        }
      } catch (error) {
        console.error('Camera access denied:', error);
        setCameraPermission(false);
      }
    };

    if (roomId) {
      initCamera();
    }

    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [roomId, isMobile]);

  const handleDetection = useCallback((data: DetectionData) => {
    setDetectionInfo(data);

    if (data.suspiciousActivity) {
      socket.emit('detection-data', {
        type: 'suspicious_activity',
        data: {
          eyeDirection: data.eyeDirection,
          handPresent: data.handPresent,
          message: `Suspicious activity detected: Looking ${data.eyeDirection}, hands: ${data.handPresent ? 'present' : 'none'}`
        },
        severity: 'high',
        timestamp: Date.now()
      });
      setLastAlert('Suspicious activity detected');
      setTimeout(() => setLastAlert(null), 3000);
    }

    if (data.eyeDirection !== 'center') {
      socket.emit('detection-data', {
        type: 'eye_movement',
        data: { direction: data.eyeDirection },
        severity: 'low',
        timestamp: Date.now()
      });
    }

    if (data.handPresent) {
      socket.emit('detection-data', {
        type: 'hand_movement',
        data: { detected: true },
        severity: 'low',
        timestamp: Date.now()
      });
    }
  }, [socket]);

  const { isInitialized: isAIInitialized } = useAIDetection({
    videoRef,
    canvasRef,
    onDetection: handleDetection,
    enabled: isCameraReady,
    isMobile
  });

  useEffect(() => {
    if (!isCameraReady || !socket.isConnected) return;

    const sendFrame = () => {
      if (canvasRef.current) {
        const frame = canvasRef.current.toDataURL('image/jpeg', isMobile ? 0.5 : 0.7);
        
        const startTime = Date.now();
        socket.emit('video-frame', {
          frame,
          timestamp: Date.now(),
          metadata: detectionInfo
        });

        const transmissionTime = Date.now() - startTime;
        let quality: 'good' | 'poor' | 'bad' = 'good';
        if (transmissionTime > 500) quality = 'poor';
        if (transmissionTime > 1000) quality = 'bad';
        
        setNetworkQuality(quality);
        socket.emit('network-quality', { quality });
      }
    };

    frameIntervalRef.current = setInterval(sendFrame, isMobile ? 300 : 150);
    setIsStreaming(true);

    return () => {
      if (frameIntervalRef.current) {
        clearInterval(frameIntervalRef.current);
      }
      setIsStreaming(false);
    };
  }, [isCameraReady, socket, detectionInfo, isMobile]);

  const captureScreenshot = () => {
    if (canvasRef.current) {
      const image = canvasRef.current.toDataURL('image/jpeg');
      socket.emit('screenshot', {
        image,
        reason: 'Manual capture'
      });
      setLastAlert('Screenshot captured');
      setTimeout(() => setLastAlert(null), 2000);
    }
  };

  if (!roomId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Invalid Room</h1>
          <p className="text-gray-600">No room ID provided.</p>
        </div>
      </div>
    );
  }

  if (cameraPermission === false) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-6 text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Camera Access Required</h1>
          <p className="text-gray-600 mb-4">
            This interview monitoring session requires camera access. Please allow camera permissions and reload the page.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="w-full py-2 px-4 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      <div className="relative h-screen">
        <div className="absolute inset-0">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full"
          />
          <div className="grid-overlay"></div>
        </div>

        <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full ${
              connectionStatus === 'connected' ? 'bg-green-500 animate-pulse' :
              connectionStatus === 'connecting' ? 'bg-yellow-500' : 'bg-red-500'
            }`}></div>
            <span className="text-white text-sm font-medium bg-black bg-opacity-50 px-2 py-1 rounded">
              {connectionStatus === 'connected' ? 'Connected to HR' :
               connectionStatus === 'connecting' ? 'Connecting...' : 'Disconnected'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {isStreaming && (
              <span className="px-2 py-1 bg-red-600 text-white text-xs font-medium rounded animate-pulse">
                LIVE
              </span>
            )}
            <span className={`text-xs font-medium px-2 py-1 rounded bg-black bg-opacity-50 text-white ${
              networkQuality === 'good' ? 'text-green-400' :
              networkQuality === 'poor' ? 'text-yellow-400' : 'text-red-400'
            }`}>
              {networkQuality === 'good' ? 'Good' : networkQuality === 'poor' ? 'Poor' : 'Bad'}
            </span>
          </div>
        </div>

        {detectionInfo && (
          <div className="absolute bottom-20 left-4 right-4 bg-black bg-opacity-70 rounded-lg p-3 text-white text-sm">
            <div className="flex items-center justify-between">
              <span>Eye: <strong className={detectionInfo.eyeDirection !== 'center' ? 'text-yellow-400' : ''}>
                {detectionInfo.eyeDirection}
              </strong></span>
              <span>Hands: <strong>{detectionInfo.handPresent ? 'Yes' : 'No'}</strong></span>
              <span>AI: <strong className={isAIInitialized ? 'text-green-400' : 'text-yellow-400'}>
                {isAIInitialized ? 'Active' : 'Loading'}
              </strong></span>
            </div>
          </div>
        )}

        {lastAlert && (
          <div className="absolute top-20 left-4 right-4 bg-red-600 text-white px-4 py-3 rounded-lg shadow-lg animate-pulse">
            <p className="font-medium text-center">{lastAlert}</p>
          </div>
        )}

        <div className="absolute bottom-4 left-4 right-4 flex items-center justify-center gap-3">
          <button
            onClick={captureScreenshot}
            className="p-3 bg-white bg-opacity-20 hover:bg-opacity-30 rounded-full transition-colors"
            title="Capture Screenshot"
          >
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
        </div>

        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-black bg-opacity-50 px-3 py-1 rounded-full">
          <p className="text-white text-xs">Room: {roomId}</p>
        </div>
      </div>
    </div>
  );
}
