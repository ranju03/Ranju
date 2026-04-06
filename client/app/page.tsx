'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function Home() {
  const [serverStatus, setServerStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [roomId, setRoomId] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:5000'}/health`);
        setServerStatus(r.ok ? 'online' : 'offline');
      } catch { setServerStatus('offline'); }
    })();
  }, []);

  const handleJoinRoom = () => {
    if (roomId.trim()) {
      window.location.href = `/join/${roomId.trim()}`;
    }
  };

  return (
    <main className="min-h-screen relative overflow-hidden" style={{ background: 'var(--bg-base)' }}>
      {/* Ambient glows */}
      <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.12) 0%, transparent 70%)' }} />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(6,182,212,0.08) 0%, transparent 70%)' }} />

      <div className="container mx-auto px-4 py-16 relative z-10">
        <div className="max-w-4xl mx-auto">

          {/* ── Hero ── */}
          <div className="text-center mb-16 animate-fade-in">
            {/* Logo mark */}
            <div className="w-20 h-20 rounded-3xl mx-auto mb-6 flex items-center justify-center animate-float animate-pulse-glow"
              style={{ background: 'linear-gradient(135deg, var(--primary), var(--accent))', boxShadow: '0 0 40px var(--primary-glow)' }}>
              <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
              </svg>
            </div>

            <h1 className="text-5xl md:text-6xl font-extrabold mb-4 bg-clip-text text-transparent"
              style={{ backgroundImage: 'linear-gradient(135deg, #f1f5f9, var(--primary-light), var(--accent))' }}>
              AI Interview Monitor
            </h1>
            <p className="text-lg md:text-xl max-w-xl mx-auto mb-8" style={{ color: 'var(--text-secondary)' }}>
              Real-time AI-powered proctoring system. Detect suspicious behavior, track gaze & hands — all from a browser link.
            </p>

            {/* Server status */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full"
              style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
              <span className={`w-2 h-2 rounded-full ${
                serverStatus === 'online' ? 'status-dot-online animate-pulse' :
                serverStatus === 'offline' ? 'status-dot-offline' : 'status-dot-warning animate-pulse'
              }`} />
              <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Server: {serverStatus === 'checking' ? 'Checking...' : serverStatus === 'online' ? 'Online' : 'Offline'}
              </span>
            </div>
          </div>

          {/* ── Cards ── */}
          <div className="grid md:grid-cols-2 gap-5 mb-12">
            {/* HR Dashboard */}
            <Link href="/dashboard" className="dark-card p-7 group transition-all duration-300 hover:scale-[1.02] block"
              style={{ boxShadow: 'var(--shadow-md)' }}>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-5 transition-all duration-300 group-hover:scale-110"
                style={{ background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.3)' }}>
                <svg className="w-6 h-6" style={{ color: 'var(--primary-light)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
                </svg>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>HR Dashboard</h2>
                <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: 'rgba(99,102,241,0.2)', color: 'var(--primary-light)' }}>
                  Interviewer
                </span>
              </div>
              <p className="text-sm leading-relaxed mb-5" style={{ color: 'var(--text-secondary)' }}>
                Create monitoring sessions, stream live candidate feeds, track behavioral patterns and receive instant alerts.
              </p>
              <div className="flex items-center gap-1 font-semibold text-sm transition-all"
                style={{ color: 'var(--primary-light)' }}>
                Open Dashboard
                <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </Link>

            {/* Worker Client */}
            <div className="dark-card p-7" style={{ boxShadow: 'var(--shadow-md)' }}>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-5"
                style={{ background: 'rgba(6,182,212,0.12)', border: '1px solid rgba(6,182,212,0.25)' }}>
                <svg className="w-6 h-6" style={{ color: 'var(--primary-light)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>Worker Client</h2>
                <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: 'rgba(6,182,212,0.2)', color: 'var(--primary-light)' }}>
                  Candidate
                </span>
              </div>
              <p className="text-sm leading-relaxed mb-4" style={{ color: 'var(--text-secondary)' }}>
                Join a monitoring session via secure link or enter room ID directly.
              </p>
              
              {/* Room ID Input */}
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
                  Enter Room ID:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    placeholder="e.g., abc12345"
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    style={{ 
                      background: 'var(--bg-input)', 
                      borderColor: 'var(--border-input)',
                      color: 'var(--text-primary)'
                    }}
                  />
                  <button
                    onClick={handleJoinRoom}
                    disabled={!roomId.trim()}
                    className="px-4 py-2 rounded-md font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{ 
                      background: roomId.trim() ? 'var(--primary)' : 'var(--primary-muted)',
                      color: 'white'
                    }}
                  >
                    Join
                  </button>
                </div>
              </div>
              
              <div className="flex items-center gap-1 font-semibold text-sm transition-all"
                style={{ color: 'var(--primary-light)' }}>
                Access via link shared by the HR interviewer
                <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </div>
          </div>

          {/* ── Feature Strip ── */}
          <div className="dark-card p-6" style={{ boxShadow: 'var(--shadow-md)' }}>
            <h3 className="text-xs font-bold uppercase tracking-widest mb-5" style={{ color: 'var(--text-muted)' }}>
              Core Features
            </h3>
            <div className="grid md:grid-cols-3 gap-5">
              {[
                { icon: '👁', title: 'Eye Tracking', desc: 'Detect gaze direction and off-screen glances in real time' },
                { icon: '✋', title: 'Hand Detection', desc: 'Monitor suspicious hand movements and device usage' },
                { icon: '⚡', title: 'Instant Alerts', desc: 'Real-time notifications with severity classification' },
                { icon: '📱', title: 'Mobile Ready', desc: 'Works on any device — phone, tablet, or desktop browser' },
                { icon: '🔗', title: 'Easy Sharing', desc: 'One-click share via WhatsApp, Email, or direct link' },
                { icon: '🧠', title: 'AI-Powered', desc: 'MediaPipe and computer vision for intelligent detection' },
              ].map(f => (
                <div key={f.title} className="flex items-start gap-3 p-3 rounded-xl transition-all hover:bg-white/[0.03]">
                  <span className="text-2xl flex-shrink-0">{f.icon}</span>
                  <div>
                    <h4 className="text-sm font-semibold mb-0.5" style={{ color: 'var(--text-primary)' }}>{f.title}</h4>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="text-center text-xs mt-8" style={{ color: 'var(--text-muted)' }}>
            AI Interview Monitor · Built for secure, real-time proctoring
          </p>
        </div>
      </div>
    </main>
  );
}
