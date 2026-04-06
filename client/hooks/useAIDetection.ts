'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { FaceMesh } from '@mediapipe/face_mesh';
import { Hands } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';

declare global {
  interface Window {
    captureScreenshot?: (image: string, reason: string) => void;
  }
}

interface DetectionData {
  eyeDirection: string;
  handPresent: boolean;
  suspiciousActivity: boolean;
  confidence: number;
}

interface UseAIDetectionProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  onDetection: (data: DetectionData) => void;
  enabled: boolean;
  isMobile?: boolean;
}

export function useAIDetection({
  videoRef,
  canvasRef,
  onDetection,
  enabled,
  isMobile = false
}: UseAIDetectionProps) {
  const faceMeshRef = useRef<FaceMesh | null>(null);
  const handsRef = useRef<Hands | null>(null);
  const cameraRef = useRef<Camera | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const lastDetectionTime = useRef(0);
  const detectionBuffer = useRef<DetectionData[]>([]);

  const calculateEyeDirection = useCallback((landmarks: any[]) => {
    const leftEye = landmarks[33];
    const rightEye = landmarks[263];
    const noseTip = landmarks[1];
    const leftEyeInner = landmarks[133];
    const rightEyeInner = landmarks[362];

    const leftGazeRatio = (leftEyeInner.x - leftEye.x) / (rightEye.x - leftEye.x);
    const rightGazeRatio = (rightEye.x - rightEyeInner.x) / (rightEye.x - leftEye.x);
    const avgGazeRatio = (leftGazeRatio + rightGazeRatio) / 2;

    if (avgGazeRatio < 0.4) return 'left';
    if (avgGazeRatio > 0.6) return 'right';
    if (noseTip.y < 0.4) return 'up';
    if (noseTip.y > 0.6) return 'down';
    return 'center';
  }, []);

  const analyzeSuspiciousActivity = useCallback((
    eyeDirection: string,
    handLandmarks: any[] | null,
    faceLandmarks: any[]
  ) => {
    const now = Date.now();

    let suspiciousScore = 0;
    let reasons: string[] = [];

    if (eyeDirection !== 'center' && eyeDirection !== 'up') {
      suspiciousScore += 1;
      reasons.push(`Looking ${eyeDirection}`);
    }

    if (handLandmarks) {
      const handCount = handLandmarks.length;
      if (handCount > 1) {
        suspiciousScore += 2;
        reasons.push('Multiple hands detected');
      }

      handLandmarks.forEach((hand, idx) => {
        const wrist = hand[0];
        const middleFingerTip = hand[12];
        const isHandBelowScreen = wrist.y > 0.8;
        const isHandToSide = wrist.x < 0.2 || wrist.x > 0.8;

        if (isHandBelowScreen) {
          suspiciousScore += 1;
          reasons.push(`Hand ${idx + 1} below screen area`);
        }
        if (isHandToSide) {
          suspiciousScore += 1;
          reasons.push(`Hand ${idx + 1} at screen edge`);
        }

        const fingerSpread = Math.abs(middleFingerTip.x - wrist.x);
        if (fingerSpread > 0.3) {
          suspiciousScore += 0.5;
        }
      });
    }

    const mouth = [faceLandmarks[13], faceLandmarks[14]];
    const mouthOpen = Math.abs(mouth[0].y - mouth[1].y) > 0.05;
    if (mouthOpen && eyeDirection !== 'center') {
      suspiciousScore += 0.5;
    }

    const recentDetections = detectionBuffer.current.filter(
      d => now - (d as any).timestamp < 5000
    );

    const lookingAwayCount = recentDetections.filter(
      d => d.eyeDirection !== 'center'
    ).length;

    if (lookingAwayCount > 10) {
      suspiciousScore += 2;
      reasons.push('Frequent looking away');
    }

    return {
      isSuspicious: suspiciousScore >= 3,
      score: suspiciousScore,
      reasons
    };
  }, []);

  const onDetectionRef = useRef(onDetection);
  useEffect(() => {
    onDetectionRef.current = onDetection;
  }, [onDetection]);

  useEffect(() => {
    if (!enabled || !videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameSkip = isMobile ? 2 : 1;
    let frameCount = 0;

    const faceMesh = new FaceMesh({
      locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4/${file}`;
      }
    });

    faceMesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: isMobile ? 0.3 : 0.5,
      minTrackingConfidence: isMobile ? 0.3 : 0.5
    });

    const hands = new Hands({
      locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4/${file}`;
      }
    });

    hands.setOptions({
      maxNumHands: 2,
      modelComplexity: isMobile ? 0 : 1,
      minDetectionConfidence: isMobile ? 0.3 : 0.5,
      minTrackingConfidence: isMobile ? 0.3 : 0.5
    });

    let faceResults: any = null;
    let handsResults: any = null;

    faceMesh.onResults((results) => {
      faceResults = results;
      processFrame();
    });

    hands.onResults((results) => {
      handsResults = results;
    });

    const processFrame = () => {
      frameCount++;
      if (frameCount % frameSkip !== 0) return;

      const now = Date.now();
      if (now - lastDetectionTime.current < (isMobile ? 500 : 100)) return;
      lastDetectionTime.current = now;

      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;

      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      let eyeDirection = 'center';
      let handPresent = false;
      let suspiciousActivity = false;
      let confidence = 0;

      if (faceResults?.multiFaceLandmarks?.[0]) {
        const landmarks = faceResults.multiFaceLandmarks[0];

        drawConnectors(ctx, landmarks, (FaceMesh as any).FACEMESH_TESSELATION, {
          color: '#00FF00',
          lineWidth: 1
        });
        drawConnectors(ctx, landmarks, (FaceMesh as any).FACEMESH_IRISES, {
          color: '#FF0000',
          lineWidth: 2
        });

        eyeDirection = calculateEyeDirection(landmarks);
        confidence = faceResults.faceLandmarks ? 0.9 : 0.5;
      }

      let handLandmarks: any[] | null = null;
      if (handsResults?.multiHandLandmarks) {
        handPresent = handsResults.multiHandLandmarks.length > 0;
        handLandmarks = handsResults.multiHandLandmarks;

        handsResults.multiHandLandmarks.forEach((landmarks: any[]) => {
          drawConnectors(ctx, landmarks, (Hands as any).HAND_CONNECTIONS, {
            color: '#00FF00',
            lineWidth: 2
          });
          drawLandmarks(ctx, landmarks, {
            color: '#FF0000',
            lineWidth: 1
          });
        });
      }

      if (faceResults?.multiFaceLandmarks?.[0]) {
        const analysis = analyzeSuspiciousActivity(
          eyeDirection,
          handLandmarks,
          faceResults.multiFaceLandmarks[0]
        );
        suspiciousActivity = analysis.isSuspicious;

        if (analysis.isSuspicious) {
          ctx.strokeStyle = '#FF0000';
          ctx.lineWidth = 4;
          ctx.strokeRect(0, 0, canvas.width, canvas.height);
          
          ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
          ctx.fillRect(0, 0, canvas.width, 40);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '20px Arial';
          ctx.fillText(`ALERT: ${analysis.reasons.join(', ')}`, 10, 28);
          
          // Auto capture screenshot on suspicious activity
          const screenshot = canvas.toDataURL('image/jpeg', 0.8);
          if (typeof window !== 'undefined' && window.captureScreenshot) {
            window.captureScreenshot(screenshot, `Suspicious: ${analysis.reasons.join(', ')}`);
          }
        }
      }

      const detectionData: DetectionData = {
        eyeDirection,
        handPresent,
        suspiciousActivity,
        confidence
      };

      (detectionData as any).timestamp = now;
      detectionBuffer.current.push(detectionData);
      detectionBuffer.current = detectionBuffer.current.slice(-50);

      onDetectionRef.current(detectionData);
    };

    const camera = new Camera(video, {
      onFrame: async () => {
        await faceMesh.send({ image: video });
        await hands.send({ image: video });
      },
      width: isMobile ? 640 : 1280,
      height: isMobile ? 480 : 720
    });

    faceMeshRef.current = faceMesh;
    handsRef.current = hands;
    cameraRef.current = camera;

    navigator.mediaDevices.getUserMedia({ video: true })
      .then((stream) => {
        video.srcObject = stream;
        camera.start().then(() => {
          setIsInitialized(true);
          console.log('Camera initialized successfully');
        }).catch((err) => {
          console.error('Camera initialization error:', err);
          setIsInitialized(false);
        });
      })
      .catch((err) => {
        console.error('Camera permission error:', err);
        setIsInitialized(false);
      });

    return () => {
      camera.stop();
      faceMesh.close();
      hands.close();
      setIsInitialized(false);
    };
  }, [enabled, videoRef, canvasRef, onDetection, isMobile, calculateEyeDirection, analyzeSuspiciousActivity]);

  return { isInitialized };
}

export type { DetectionData };
