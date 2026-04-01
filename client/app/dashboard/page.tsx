'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useSocket } from '@/hooks/useSocket';
import { v4 as uuidv4 } from 'uuid';

interface Alert { id: string; severity: 'low'|'medium'|'high'|'critical'; message: string; timestamp: number; }
interface RoomInfo { roomId: string; shareableLink: string; }

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

const StatCard = ({ value, label, color }: { value: string | number; label: string; color: string }) => (
  <div className="bg-zinc-900 border border-zinc-800 p-6 text-center rounded-[2rem] flex-1 shadow-inner">
    <p className={`text-4xl font-black ${color}`}>{value}</p>
    <p className="text-xs text-zinc-500 uppercase mt-2 font-bold tracking-widest">{label}</p>
  </div>
);

export default function Dashboard() {
  const [hrId] = useState(() => uuidv4());
  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [workerConnected, setWorkerConnected] = useState(false);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [detectionData, setDetectionData] = useState<any>(null);
  const [streamMode, setStreamMode] = useState<'webrtc' | 'jpeg' | 'waiting'>('waiting');
  const [stats, setStats] = useState({ totalAlerts: 0, suspiciousEvents: 0, duration: 0 });
  const [linkCopied, setLinkCopied] = useState(false);

  const webrtcVideoRef = useRef<HTMLVideoElement>(null); 
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const jpegImgRef     = useRef<HTMLImageElement>(null);
  const hrVideoRef     = useRef<HTMLVideoElement>(null);
  const peerConnRef    = useRef<RTCPeerConnection | null>(null);
  const screenPeerConnRef = useRef<RTCPeerConnection | null>(null);
  const [hrCameraEnabled, setHrCameraEnabled] = useState(false);
  const hrStreamRef = useRef<MediaStream | null>(null);

  const { on, off, emit, isConnected, joinRoom } = useSocket({
    roomId: roomInfo?.roomId || '', role: 'hr', userId: hrId,
    onConnect: () => { if (roomInfo?.roomId) joinRoom(); }
  });

  const createRoom = async () => {
    setIsCreatingRoom(true);
    try {
      const r = await fetch('/api/rooms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hrId }) });
      if (r.ok) {
        const d = await r.json(); 
        const origin = window.location.origin;
        d.shareableLink = `${origin}/candidate.html?roomId=${d.roomId}`;
        setRoomInfo(d); setWorkerConnected(false); setStreamMode('waiting'); setAlerts([]); joinRoom();
      }
    } catch (e) {} finally { setIsCreatingRoom(false); }
  };

  useEffect(() => {
    on('worker-connected', () => { setWorkerConnected(true); if (roomInfo?.roomId) emit('hr-ready-for-webrtc', { roomId: roomInfo.roomId }); });
    on('worker-disconnected', () => { setWorkerConnected(false); setStreamMode('waiting'); });
    on('webrtc-offer', async ({ sdp }: { sdp: string }) => {
      if (peerConnRef.current) peerConnRef.current.close();
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      peerConnRef.current = pc;
      if (hrStreamRef.current) hrStreamRef.current.getTracks().forEach(t => pc.addTrack(t, hrStreamRef.current!));
      pc.onicecandidate = ({ candidate }) => candidate && emit('webrtc-ice-candidate', { roomId: roomInfo?.roomId, candidate, from: 'hr' });
      pc.ontrack = e => { if (webrtcVideoRef.current && e.streams[0]) { webrtcVideoRef.current.srcObject = e.streams[0]; setStreamMode('webrtc'); } };
      await pc.setRemoteDescription({ type: 'offer', sdp });
      const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
      emit('webrtc-answer', { roomId: roomInfo?.roomId, sdp: answer.sdp, from: 'hr' });
    });
    on('webrtc-ice-candidate', async ({ candidate }: { candidate: any }) => { try { if (peerConnRef.current && candidate) await peerConnRef.current.addIceCandidate(candidate); } catch(e){} });
    on('screen-offer', async ({ sdp }: { sdp: string }) => {
       if (screenPeerConnRef.current) screenPeerConnRef.current.close();
       const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
       screenPeerConnRef.current = pc;
       pc.onicecandidate = ({ candidate }) => candidate && emit('screen-ice-candidate', { roomId: roomInfo?.roomId, candidate, from: 'hr' });
       pc.ontrack = e => { if (screenVideoRef.current && e.streams[0]) screenVideoRef.current.srcObject = e.streams[0]; };
       await pc.setRemoteDescription({ type: 'offer', sdp });
       const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
       emit('screen-answer', { roomId: roomInfo?.roomId, sdp: answer.sdp, from: 'hr' });
    });
    on('screen-ice-candidate', async ({ candidate }: { candidate: any }) => { try { if (screenPeerConnRef.current && candidate) await screenPeerConnRef.current.addIceCandidate(candidate); } catch(e){} });
    on('video-frame', ({ frame, metadata }: { frame: string; metadata: any }) => {
      if (streamMode !== 'webrtc') { setStreamMode('jpeg'); if (jpegImgRef.current) jpegImgRef.current.src = frame; }
      if (metadata) setDetectionData(metadata);
    });
    on('alert', (a: Alert) => setAlerts(p => [a, ...p].slice(0, 50)));
    return () => { off('worker-connected'); off('worker-disconnected'); off('webrtc-offer'); off('webrtc-ice-candidate'); off('screen-offer'); off('screen-ice-candidate'); off('alert'); off('video-frame'); };
  }, [on, off, emit, roomInfo?.roomId, streamMode]);

  useEffect(() => {
    if (!roomInfo?.roomId) return;
    const interval = setInterval(async () => {
      try {
        const r = await fetch(`/api/rooms/${roomInfo.roomId}/stats`);
        if (r.ok) setStats(await r.json());
      } catch {}
    }, 4000);
    return () => clearInterval(interval);
  }, [roomInfo?.roomId]);

  const toggleHrCamera = async () => {
    if (!hrCameraEnabled) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        hrStreamRef.current = s; if (hrVideoRef.current) hrVideoRef.current.srcObject = s;
        setHrCameraEnabled(true); if (workerConnected && roomInfo?.roomId) emit('hr-ready-for-webrtc', { roomId: roomInfo.roomId });
      } catch (e) {}
    } else {
      if (hrStreamRef.current) hrStreamRef.current.getTracks().forEach(t => t.stop());
      hrStreamRef.current = null; setHrCameraEnabled(false);
      if (roomInfo?.roomId) emit('hr-ready-for-webrtc', { roomId: roomInfo.roomId });
    }
  };

  const shareWA = () => { if (roomInfo) window.open(`https://wa.me/?text=Join the Private AI Interview: ${encodeURIComponent(roomInfo.shareableLink)}`, '_blank'); };
  const shareEmail = () => { if (roomInfo) window.open(`mailto:?subject=Interview Invitation&body=Join the secure AI-proctored interview here: \n\n${roomInfo.shareableLink}`, '_blank'); };

  return (
    <div className="min-h-screen bg-black text-white p-6 font-sans">
      <header className="container mx-auto py-6 flex justify-between items-center bg-zinc-950/50 backdrop-blur-xl border border-white/5 rounded-[2.5rem] px-8 mb-10 shadow-2xl">
        <div className="flex items-center gap-4 text-2xl font-black italic tracking-tighter text-indigo-500">AI MONITOR</div>
        <div className="flex items-center gap-4">
           <button onClick={toggleHrCamera} className={`px-8 py-3 rounded-2xl text-sm font-black uppercase transition-all ${hrCameraEnabled ? 'bg-indigo-600 text-white shadow-[0_0_30px_rgba(79,70,229,0.5)]' : 'bg-zinc-900 text-zinc-500 hover:text-white'}`}>{hrCameraEnabled ? 'Face Live' : 'Start My Face'}</button>
           <button onClick={() => roomInfo && window.open(`/api/rooms/${roomInfo.roomId}/report`)} disabled={!roomInfo} className="bg-white text-black px-6 py-3 rounded-2xl text-sm font-black uppercase hover:bg-zinc-200 transition-all disabled:opacity-30">Download Report ↓</button>
        </div>
      </header>

      <main className="container mx-auto">
        {!roomInfo ? (
          <div className="min-h-[50vh] flex items-center justify-center"><div className="bg-zinc-950 border border-zinc-900 p-16 rounded-[4rem] text-center max-w-sm"><h2 className="text-3xl font-black mb-8 leading-tight">Secure Proctoring Platform</h2><button onClick={createRoom} disabled={isCreatingRoom} className="w-full py-5 bg-indigo-600 rounded-3xl font-black text-xl shadow-[0_0_50px_rgba(79,70,229,0.45)]">New Session</button></div></div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-8">
              <div className="grid md:grid-cols-2 gap-8">
                <div className="bg-zinc-950 border border-zinc-800 rounded-[3rem] overflow-hidden shadow-2xl relative">
                   <div className="aspect-video bg-black flex items-center justify-center">
                    <video ref={webrtcVideoRef} autoPlay playsInline muted className="w-full h-full object-contain" style={{ display: streamMode === 'webrtc' ? 'block' : 'none' }} />
                    <img ref={jpegImgRef} className="w-full h-full object-contain" alt="feed" style={{ display: streamMode === 'jpeg' ? 'block' : 'none' }} />
                    {streamMode === 'waiting' && <div className="text-sm font-bold text-zinc-800 uppercase animate-pulse">Waiting for visual feed...</div>}
                  </div>
                  <div className="absolute top-6 left-6 px-4 py-2 bg-black/60 rounded-2xl text-[10px] font-black text-indigo-400 border border-indigo-400/20 uppercase tracking-[0.2em] backdrop-blur-md">Candidate Face</div>
                </div>
                <div className="bg-zinc-950 border border-zinc-800 rounded-[3rem] overflow-hidden shadow-2xl relative">
                  <div className="aspect-video bg-zinc-900"><video ref={screenVideoRef} autoPlay playsInline muted className="w-full h-full object-contain" /></div>
                  <div className="absolute top-6 left-6 px-4 py-2 bg-black/60 rounded-2xl text-[10px] font-black text-cyan-400 border border-cyan-400/20 uppercase tracking-[0.2em] backdrop-blur-md">Candidate Screen</div>
                </div>
              </div>
              <div className="flex gap-6">
                  <StatCard value={stats.totalAlerts} label="Violations Detected" color="text-red-500" />
                  <StatCard value={stats.suspiciousEvents} label="Suspicion Score" color="text-orange-500" />
                  <StatCard value={`${Math.floor(stats.duration / 60)}m`} label="Session Time" color="text-indigo-400" />
              </div>
            </div>

            <div className="lg:col-span-4 space-y-8">
              <div className="bg-zinc-950 border border-zinc-800 p-8 rounded-[3.5rem] shadow-xl">
                <h3 className="text-lg font-black mb-6 uppercase italic text-zinc-500">Share Invite Link</h3>
                <div className="flex gap-2 mb-6">
                   <button onClick={shareWA} className="flex-1 py-4 bg-emerald-600 rounded-2xl font-black text-xs uppercase hover:shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all">WhatsApp</button>
                   <button onClick={shareEmail} className="flex-1 py-4 bg-zinc-800 border border-white/5 rounded-2xl font-black text-xs uppercase hover:bg-zinc-700 transition-all">Email</button>
                </div>
                <input readOnly value={roomInfo.shareableLink} className="w-full bg-zinc-900 px-6 py-4 rounded-2xl text-xs text-zinc-500 mb-4 outline-none border border-zinc-800 focus:border-indigo-500" />
                <button onClick={() => { navigator.clipboard.writeText(roomInfo.shareableLink); setLinkCopied(true); setTimeout(()=>setLinkCopied(false),2000); }} className={`w-full py-5 rounded-2xl font-black text-sm uppercase transition-all ${linkCopied ? 'bg-emerald-500 text-white' : 'bg-white text-black'}`}>{linkCopied ? 'Copied ✓' : 'Copy Session Link'}</button>
              </div>

              <div className="bg-zinc-950 border border-zinc-800 p-10 rounded-[3.5rem] h-[520px] flex flex-col shadow-xl">
                <h3 className="text-sm font-black mb-8 text-zinc-600 italic uppercase">Stealth Activity Stream</h3>
                <div className="flex-1 overflow-y-auto space-y-4 pr-3 scrollbar-hide">
                  {alerts.length === 0 ? <div className="h-full flex items-center justify-center text-xs text-zinc-800 font-black italic uppercase tracking-widest opacity-20">All Clear</div> : alerts.map(a => (
                    <div key={a.id} className={`p-6 rounded-[2rem] border-2 ${a.severity==='critical'?'bg-red-500/10 border-red-500/20 shadow-[0_0_20px_rgba(239,68,68,0.1)]':'bg-zinc-900 border-white/5'}`}>
                      <div className="flex justify-between items-center mb-2"><span className={`text-[10px] font-black uppercase tracking-widest ${a.severity==='critical'?'text-red-500':'text-orange-500'}`}>{a.severity} Violation</span><span className="text-[10px] text-zinc-600 font-mono font-bold">{new Date(a.timestamp).toLocaleTimeString()}</span></div>
                      <p className="text-base text-zinc-100 font-bold leading-tight">{a.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {hrCameraEnabled && (
        <div className="fixed bottom-10 right-10 w-72 aspect-video rounded-[3rem] overflow-hidden border-4 border-indigo-600 shadow-[0_0_60px_rgba(79,70,229,0.5)] z-50 animate-in zoom-in slide-in-from-bottom-10 duration-500">
          <video ref={hrVideoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
          <div className="absolute top-5 left-5 px-3 py-1 bg-black/80 rounded-lg text-[10px] font-black text-indigo-400">SELF (INTERVIEWER)</div>
        </div>
      )}
    </div>
  );
}
