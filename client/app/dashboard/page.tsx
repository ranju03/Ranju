'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useSocket } from '@/hooks/useSocket';
import { v4 as uuidv4 } from 'uuid';

interface Alert {
  id: string;
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  timestamp: number;
  details?: any;
}

interface RoomInfo {
  roomId: string;
  shareableLink: string;
  status: string;
}

interface Question {
  id: string;
  question: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];
  category?: string;
}

interface QuestionCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export default function Dashboard() {
  const [hrId] = useState(() => uuidv4());
  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [workerConnected, setWorkerConnected] = useState(false);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [videoFrame, setVideoFrame] = useState<string | null>(null);
  const [detectionData, setDetectionData] = useState<any>(null);
  const [networkQuality, setNetworkQuality] = useState<string>('good');
  const [stats, setStats] = useState({
    totalAlerts: 0,
    suspiciousEvents: 0,
    eyeMovements: 0,
    handMovements: 0,
    duration: 0
  });

  // HR Questions State
  const [questions, setQuestions] = useState<Question[]>([]);
  const [categories, setCategories] = useState<QuestionCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [askedQuestions, setAskedQuestions] = useState<string[]>([]);

  const socket = useSocket({
    roomId: roomInfo?.roomId || '',
    role: 'hr',
    userId: hrId,
    onConnect: () => {
      if (roomInfo?.roomId) {
        socket.joinRoom();
      }
    }
  });

  useEffect(() => {
    socket.on('worker-connected', () => {
      setWorkerConnected(true);
    });

    socket.on('worker-disconnected', () => {
      setWorkerConnected(false);
    });

    socket.on('alert', (alert: Alert) => {
      setAlerts(prev => [alert, ...prev].slice(0, 100));
    });

    socket.on('video-frame', ({ frame, metadata }: { frame: string; metadata: any }) => {
      setVideoFrame(frame);
      if (metadata) {
        setDetectionData(metadata);
      }
    });

    socket.on('detection-update', (data: any) => {
      setDetectionData(data);
    });

    socket.on('network-quality', ({ quality }: { quality: string }) => {
      setNetworkQuality(quality);
    });

    return () => {
      socket.off('worker-connected');
      socket.off('worker-disconnected');
      socket.off('alert');
      socket.off('video-frame');
      socket.off('detection-update');
      socket.off('network-quality');
    };
  }, [socket]);

  useEffect(() => {
    if (!roomInfo?.roomId) return;

    const interval = setInterval(async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:5000'}/api/rooms/${roomInfo.roomId}/stats`
        );
        if (response.ok) {
          const data = await response.json();
          setStats(data);
        }
      } catch (error) {
        console.error('Failed to fetch stats:', error);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [roomInfo?.roomId]);

  const createRoom = async () => {
    setIsCreatingRoom(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:5000'}/api/rooms`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hrId })
        }
      );

      if (response.ok) {
        const data = await response.json();
        setRoomInfo(data);
        socket.joinRoom();
      }
    } catch (error) {
      console.error('Failed to create room:', error);
    } finally {
      setIsCreatingRoom(false);
    }
  };

  const copyLink = () => {
    if (roomInfo?.shareableLink) {
      navigator.clipboard.writeText(roomInfo.shareableLink);
    }
  };

  // HR Questions Functions
  const fetchCategories = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:5000'}/api/questions/categories`
      );
      if (response.ok) {
        const data = await response.json();
        setCategories(data);
      }
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    }
  };

  const fetchQuestions = async () => {
    setIsLoadingQuestions(true);
    try {
      const params = new URLSearchParams();
      if (selectedCategory !== 'all') params.append('category', selectedCategory);
      if (selectedDifficulty !== 'all') params.append('difficulty', selectedDifficulty);
      params.append('count', '10');
      params.append('random', 'true');

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:5000'}/api/questions?${params}`
      );
      if (response.ok) {
        const data = await response.json();
        setQuestions(data);
        setCurrentQuestionIndex(0);
      }
    } catch (error) {
      console.error('Failed to fetch questions:', error);
    } finally {
      setIsLoadingQuestions(false);
    }
  };

  const markQuestionAsAsked = (questionId: string) => {
    if (!askedQuestions.includes(questionId)) {
      setAskedQuestions([...askedQuestions, questionId]);
    }
  };

  const nextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const prevQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  // Load categories on mount
  useEffect(() => {
    fetchCategories();
  }, []);

  // Load questions when filters change
  useEffect(() => {
    if (roomInfo) {
      fetchQuestions();
    }
  }, [selectedCategory, selectedDifficulty, roomInfo]);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'low': return 'bg-green-100 text-green-800 border-green-200';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'critical': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getNetworkQualityColor = () => {
    switch (networkQuality) {
      case 'good': return 'text-green-500';
      case 'poor': return 'text-yellow-500';
      case 'bad': return 'text-red-500';
      default: return 'text-gray-500';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">HR Dashboard</h1>
                <p className="text-sm text-gray-500">Interview Monitoring System</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${socket.isConnected ? 'bg-green-500' : 'bg-red-500'}`}></span>
                <span className="text-sm text-gray-600">
                  {socket.isConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              {workerConnected && (
                <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
                  Worker Online
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        {!roomInfo ? (
          <div className="max-w-md mx-auto">
            <div className="bg-white rounded-xl shadow-lg p-8 text-center">
              <div className="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">Create Monitoring Session</h2>
              <p className="text-gray-600 mb-6">
                Start a new interview monitoring session and share the link with the candidate.
              </p>
              <button
                onClick={createRoom}
                disabled={isCreatingRoom}
                className="w-full py-3 px-4 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isCreatingRoom ? 'Creating...' : 'Create Session'}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                <div className="p-4 border-b flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900">Live Video Feed</h3>
                  <div className="flex items-center gap-3">
                    <span className={`text-sm ${getNetworkQualityColor()}`}>
                      Network: {networkQuality}
                    </span>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      workerConnected ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                    }`}>
                      {workerConnected ? 'LIVE' : 'WAITING'}
                    </span>
                  </div>
                </div>
                <div className="aspect-video bg-gray-900 relative">
                  {videoFrame ? (
                    <img
                      src={videoFrame}
                      alt="Live feed"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-center">
                        <div className="w-16 h-16 bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-3">
                          <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          </svg>
                        </div>
                        <p className="text-gray-400">
                          {workerConnected ? 'Waiting for video...' : 'Worker not connected'}
                        </p>
                      </div>
                    </div>
                  )}
                  
                  <div className="grid-overlay opacity-30"></div>
                  
                  {detectionData && (
                    <div className="absolute bottom-4 left-4 right-4 bg-black bg-opacity-70 rounded-lg p-3 text-white text-sm">
                      <div className="flex items-center justify-between">
                        <span>Eye Direction: <strong>{detectionData.eyeDirection || 'center'}</strong></span>
                        <span>Hands: <strong>{detectionData.handPresent ? 'Detected' : 'None'}</strong></span>
                        <span>Confidence: <strong>{Math.round((detectionData.confidence || 0) * 100)}%</strong></span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-lg p-6">
                <h3 className="font-semibold text-gray-900 mb-4">Session Statistics</h3>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  <div className="text-center p-4 bg-gray-50 rounded-lg">
                    <p className="text-2xl font-bold text-gray-900">{stats.totalAlerts}</p>
                    <p className="text-sm text-gray-600">Total Alerts</p>
                  </div>
                  <div className="text-center p-4 bg-gray-50 rounded-lg">
                    <p className="text-2xl font-bold text-orange-600">{stats.suspiciousEvents}</p>
                    <p className="text-sm text-gray-600">Suspicious Events</p>
                  </div>
                  <div className="text-center p-4 bg-gray-50 rounded-lg">
                    <p className="text-2xl font-bold text-blue-600">{stats.eyeMovements}</p>
                    <p className="text-sm text-gray-600">Eye Movements</p>
                  </div>
                  <div className="text-center p-4 bg-gray-50 rounded-lg">
                    <p className="text-2xl font-bold text-green-600">{stats.handMovements}</p>
                    <p className="text-sm text-gray-600">Hand Detections</p>
                  </div>
                  <div className="text-center p-4 bg-gray-50 rounded-lg">
                    <p className="text-2xl font-bold text-purple-600">{Math.floor(stats.duration / 60)}m</p>
                    <p className="text-sm text-gray-600">Duration</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h3 className="font-semibold text-gray-900 mb-4">Shareable Link</h3>
                <div className="space-y-3">
                  <input
                    type="text"
                    value={roomInfo.shareableLink}
                    readOnly
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                  <button
                    onClick={copyLink}
                    className="w-full py-2 px-4 bg-primary-100 text-primary-700 rounded-lg font-medium hover:bg-primary-200 transition-colors"
                  >
                    Copy Link
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-3">
                  Share this link with the candidate. They can join from any device without installation.
                </p>
              </div>

              <div className="bg-white rounded-xl shadow-lg p-6">
                <h3 className="font-semibold text-gray-900 mb-4">Alert Log</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {alerts.length === 0 ? (
                    <p className="text-gray-500 text-center py-4">No alerts yet</p>
                  ) : (
                    alerts.map((alert) => (
                      <div
                        key={alert.id}
                        className={`p-3 rounded-lg border ${getSeverityColor(alert.severity)}`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium uppercase">{alert.severity}</span>
                          <span className="text-xs opacity-75">
                            {new Date(alert.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-sm font-medium">{alert.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* HR Interview Questions Panel */}
              <div className="bg-white rounded-xl shadow-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-gray-900">Interview Questions</h3>
                  <button
                    onClick={fetchQuestions}
                    disabled={isLoadingQuestions}
                    className="text-sm text-primary-600 hover:text-primary-700 disabled:opacity-50"
                  >
                    {isLoadingQuestions ? 'Loading...' : 'Refresh'}
                  </button>
                </div>

                {/* Filters */}
                <div className="space-y-3 mb-4">
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  >
                    <option value="all">All Categories</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>

                  <select
                    value={selectedDifficulty}
                    onChange={(e) => setSelectedDifficulty(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  >
                    <option value="all">All Difficulties</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>

                {/* Current Question Display */}
                {questions.length > 0 && (
                  <div className="space-y-4">
                    <div className="bg-gradient-to-r from-primary-50 to-primary-100 rounded-lg p-4 border border-primary-200">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-primary-700 uppercase">
                          Question {currentQuestionIndex + 1} of {questions.length}
                        </span>
                        <div className="flex items-center gap-2">
                          {questions[currentQuestionIndex]?.difficulty && (
                            <span className={`text-xs px-2 py-1 rounded-full ${
                              questions[currentQuestionIndex].difficulty === 'easy' ? 'bg-green-100 text-green-700' :
                              questions[currentQuestionIndex].difficulty === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                              'bg-red-100 text-red-700'
                            }`}>
                              {questions[currentQuestionIndex].difficulty}
                            </span>
                          )}
                          {askedQuestions.includes(questions[currentQuestionIndex]?.id) && (
                            <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-full">Asked</span>
                          )}
                        </div>
                      </div>
                      <p className="text-gray-900 font-medium leading-relaxed">
                        {questions[currentQuestionIndex]?.question}
                      </p>
                      {questions[currentQuestionIndex]?.tags && (
                        <div className="flex flex-wrap gap-1 mt-3">
                          {questions[currentQuestionIndex].tags.map((tag) => (
                            <span key={tag} className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Navigation */}
                    <div className="flex items-center justify-between">
                      <button
                        onClick={prevQuestion}
                        disabled={currentQuestionIndex === 0}
                        className="px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        Previous
                      </button>
                      <button
                        onClick={() => markQuestionAsAsked(questions[currentQuestionIndex]?.id)}
                        className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                      >
                        Mark as Asked
                      </button>
                      <button
                        onClick={nextQuestion}
                        disabled={currentQuestionIndex === questions.length - 1}
                        className="px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        Next
                      </button>
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                        <span>Progress</span>
                        <span>{askedQuestions.length} of {questions.length} asked</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${(askedQuestions.length / questions.length) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {questions.length === 0 && !isLoadingQuestions && roomInfo && (
                  <div className="text-center py-8 text-gray-500">
                    <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p>Click Refresh to load questions</p>
                  </div>
                )}

                {!roomInfo && (
                  <div className="text-center py-8 text-gray-500">
                    <p>Create a session to access interview questions</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
