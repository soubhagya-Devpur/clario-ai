import { useState, useEffect, useCallback, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import InputBox from './components/InputBox';
import SlideCard from './components/SlideCard';
import ChatView from './components/ChatView';
import NavigationControls from './components/NavigationControls';
import Spinner from './components/Spinner';
import AuthenticatedHeader from './components/AuthenticatedHeader';
import HistorySidebar from './components/HistorySidebar';
import DemoUpgradeCard from './components/DemoUpgradeCard';
import { explainQuestion, getUserHistory, loginDemo } from './services/api';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';
import Landing from './pages/Landing';

const DEMO_EMAIL = 'demo@clario.ai';
const DEMO_QUESTION_LIMIT = 3;

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('clario_user'));
  } catch {
    localStorage.removeItem('clario_user');
    return null;
  }
}

function normalizeDepth(depth) {
  return ['beginner', 'intermediate', 'advanced'].includes(depth) ? depth : 'intermediate';
}

function getStoredModel() {
  const storedModel = localStorage.getItem('clario_model');
  return ['groq-fast', 'groq-reasoning', 'gemini-flash'].includes(storedModel)
    ? storedModel
    : 'groq-fast';
}

function getModelLabel(model) {
  return {
    'groq-fast': 'Fast · GPT-OSS 20B',
    'groq-reasoning': 'Reasoning · Llama 3.3 70B',
    'gemini-flash': 'Gemini 2.5 Flash',
  }[model] || 'Fast · GPT-OSS 20B';
}

function normalizeFollowUps(followUps) {
  return Array.isArray(followUps)
    ? followUps.filter((followUp) => typeof followUp === 'string').map((followUp) => followUp.trim()).filter(Boolean).slice(0, 3)
    : [];
}

function ExplainerApp() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(getStoredUser);
  const isDemoUser = user?.email?.toLowerCase() === DEMO_EMAIL;
  const hasDemoSession = user?.isDemo === true && typeof user.demoSessionId === 'string';
  const historyItem = location.state?.viewSlides;

  const [view, setView] = useState(historyItem ? 'slides' : 'home'); // 'home' | 'loading' | 'slides'
  const [slides, setSlides] = useState(() => historyItem?.slides || []);
  const [followUps, setFollowUps] = useState(() => normalizeFollowUps(historyItem?.followUps));
  const [currentSlide, setCurrentSlide] = useState(0);
  const [direction, setDirection] = useState('right');
  const [error, setError] = useState(null);
  const [questionTitle, setQuestionTitle] = useState(historyItem?.question || '');
  const [mode, setMode] = useState(historyItem?.mode === 'code' ? 'code' : 'explain');
  const [depth, setDepth] = useState(() => normalizeDepth(historyItem?.depth));
  const [model, setModel] = useState(getStoredModel);
  const [usedModel, setUsedModel] = useState(historyItem?.usedModel || null);
  const [responseTimeMs, setResponseTimeMs] = useState(null);
  const [loading, setLoading] = useState(false);
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [activeHistoryId, setActiveHistoryId] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [inputResetKey, setInputResetKey] = useState(0);
  const [demoRemaining, setDemoRemaining] = useState(() => {
    if (!isDemoUser) return null;
    return Number.isInteger(user.demoRemaining)
      ? Math.min(DEMO_QUESTION_LIMIT, Math.max(0, user.demoRemaining))
      : DEMO_QUESTION_LIMIT;
  });
  const [demoSessionLoading, setDemoSessionLoading] = useState(() => isDemoUser && !hasDemoSession);
  const [demoSessionError, setDemoSessionError] = useState('');
  const generationRequestId = useRef(0);
  const demoSessionRequest = useRef(null);

  const userId = user?._id || user?.id;
  const historyIdentity = isDemoUser ? user?.demoSessionId : userId;
  const demoLimitReached = isDemoUser && demoRemaining === 0;

  const updateDemoRemaining = (remaining) => {
    if (!Number.isInteger(remaining)) return;
    const boundedRemaining = Math.min(DEMO_QUESTION_LIMIT, Math.max(0, remaining));
    setDemoRemaining(boundedRemaining);
    if (isDemoUser) {
      const updatedUser = { ...user, demoRemaining: boundedRemaining };
      localStorage.setItem('clario_user', JSON.stringify(updatedUser));
      setUser(updatedUser);
    }
  };

  const refreshHistory = useCallback(async () => {
    if (!userId) return;

    setHistoryLoading(true);
    try {
      const items = await getUserHistory(userId);
      setHistoryItems(items);
      setHistoryError('');
    } catch (historyLoadError) {
      console.error('Failed to load workspace history:', historyLoadError);
      setHistoryError('Could not load saved questions.');
    } finally {
      setHistoryLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;

    getUserHistory(userId)
      .then((items) => {
        if (!active) return;
        setHistoryItems(items);
        setHistoryError('');
        setHistoryLoading(false);
      })
      .catch((historyLoadError) => {
        if (!active) return;
        console.error('Failed to load workspace history:', historyLoadError);
        setHistoryError('Could not load saved questions.');
        setHistoryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [historyIdentity, userId]);

  useEffect(() => {
    if (!isDemoUser || hasDemoSession) return undefined;
    let active = true;
    if (!demoSessionRequest.current) {
      demoSessionRequest.current = loginDemo();
    }

    demoSessionRequest.current
      .then((demoUser) => {
        if (!active) return;
        localStorage.setItem('clario_user', JSON.stringify(demoUser));
        setUser(demoUser);
        setDemoRemaining(DEMO_QUESTION_LIMIT);
        setDemoSessionError('');
        setDemoSessionLoading(false);
      })
      .catch((sessionError) => {
        if (!active) return;
        console.error('Failed to establish demo session:', sessionError);
        setDemoSessionError('Could not start your demo session. Return to Clario and try again.');
        setDemoSessionLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hasDemoSession, isDemoUser]);

  // Load history item if navigated from Profile
  useEffect(() => {
    if (historyItem) {
      // Clear state so a refresh goes back to home
      window.history.replaceState({}, document.title);
    }
  }, [historyItem]);

  // If not logged in, redirect to login
  useEffect(() => {
    if (!user) {
      navigate('/login');
    }
  }, [user, navigate]);

  const handleModelChange = (selectedModel) => {
    const normalizedModel = ['groq-fast', 'groq-reasoning', 'gemini-flash'].includes(selectedModel)
      ? selectedModel
      : 'groq-fast';
    setModel(normalizedModel);
    localStorage.setItem('clario_model', normalizedModel);
  };

  // Handle question generation
  const handleGenerate = async (question, selectedMode, selectedDepth = depth, selectedModel = model) => {
    if (isDemoUser && demoRemaining <= 0) return;
    const requestId = generationRequestId.current + 1;
    generationRequestId.current = requestId;
    const normalizedDepth = normalizeDepth(selectedDepth);
    setError(null);
    setMode(selectedMode);
    setDepth(normalizedDepth);
    setQuestionTitle(question);
    setLoading(true);
    setView('loading');

    try {
      const data = await explainQuestion(question, userId, selectedMode, normalizedDepth, selectedModel);
      if (isDemoUser && Number.isInteger(data.demoRemaining)) {
        updateDemoRemaining(data.demoRemaining);
      }
      if (requestId === generationRequestId.current) {
        setQuestionTitle(data.question || question);
        setMode(data.mode === 'code' ? 'code' : 'explain');
        setDepth(normalizeDepth(data.depth));
        setUsedModel(data.usedModel);
        setResponseTimeMs(data.responseTimeMs ?? null);
        setSlides(data.slides);
        setFollowUps(data.followUps);
        setCurrentSlide(0);
        setDirection('right');
        setActiveHistoryId(null);
        setView('slides');
      }
      await refreshHistory();
    } catch (err) {
      if (err?.response?.status === 403 && err.response.data?.code === 'DEMO_LIMIT_REACHED') {
        updateDemoRemaining(0);
        setError(null);
        setView('home');
        return;
      }
      if (requestId !== generationRequestId.current) return;
      const msg =
        err?.response?.data?.error ||
        (err.code === 'ECONNABORTED' ? 'Request timed out. Please try again.' : null) ||
        (err.code === 'ERR_NETWORK' ? 'Cannot connect to server. Make sure the backend is running on port 5000.' : null) ||
        'Something went wrong. Please try again.';
      setError(msg);
      setView('home');
    } finally {
      if (requestId === generationRequestId.current) setLoading(false);
    }
  };



  // Navigation
  const handleNext = useCallback(() => {
    if (currentSlide < slides.length - 1) {
      setDirection('right');
      setCurrentSlide((s) => s + 1);
    }
  }, [currentSlide, slides.length]);

  const handlePrev = useCallback(() => {
    if (currentSlide > 0) {
      setDirection('left');
      setCurrentSlide((s) => s - 1);
    }
  }, [currentSlide]);

  const handleRestart = () => {
    generationRequestId.current += 1;
    setLoading(false);
    setSlides([]);
    setFollowUps([]);
    setCurrentSlide(0);
    setQuestionTitle('');
    setError(null);
    setUsedModel(null);
    setResponseTimeMs(null);
    setActiveHistoryId(null);
    setInputResetKey((key) => key + 1);
    setView('home');
  };

  const handleHistorySelect = (item) => {
    generationRequestId.current += 1;
    setLoading(false);
    setSlides(Array.isArray(item.slides) ? item.slides : []);
    setFollowUps(normalizeFollowUps(item.followUps));
    setQuestionTitle(item.question || '');
    setMode(item.mode === 'code' ? 'code' : 'explain');
    setDepth(normalizeDepth(item.depth));
    setUsedModel(item.usedModel || null);
    setResponseTimeMs(null);
    setCurrentSlide(0);
    setDirection('right');
    setError(null);
    setActiveHistoryId(item._id || null);
    setView('slides');
  };

  // Keyboard navigation
  useEffect(() => {
    if (view !== 'slides') return;

    const handleKeyDown = (e) => {
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [view, handleNext, handlePrev]);

  if (!user) return null; // Avoid flicker before redirect

  const shouldRenderChat =
    mode === 'code' || slides.some((slide) => /```/.test(slide.content));

  return (
    <div className="app-shell relative min-h-screen overflow-x-hidden">
      <AuthenticatedHeader user={user} demoRemaining={demoRemaining} />
      <div className={`workspace-layout${sidebarCollapsed ? ' is-collapsed' : ''}`}>
        <HistorySidebar
          items={historyItems}
          activeId={activeHistoryId}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          loading={historyLoading}
          error={historyError}
          onToggle={() => setSidebarCollapsed((collapsed) => !collapsed)}
          onClose={() => setMobileSidebarOpen(false)}
          onNewQuestion={handleRestart}
          onSelect={handleHistorySelect}
          onRetry={refreshHistory}
        />
        <main className="workspace-main">
          <button
            type="button"
            className="workspace-mobile-toggle"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open history sidebar"
            aria-controls="workspace-history-sidebar"
            aria-expanded={mobileSidebarOpen}
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
              <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>

          {/* Home / Input View */}
          {demoSessionLoading && (
            <div className="demo-session-message" role="status">Preparing your Instant Demo...</div>
          )}
          {demoSessionError && (
            <div className="demo-session-message" role="alert">
              <p>{demoSessionError}</p>
              <button type="button" onClick={() => navigate('/')}>Return to Clario</button>
            </div>
          )}

          {!demoSessionLoading && !demoSessionError && view === 'home' && !demoLimitReached && (
            <InputBox
              key={inputResetKey}
              onGenerate={handleGenerate}
              loading={loading}
              error={error}
              mode={mode}
              onModeChange={setMode}
              depth={depth}
              onDepthChange={setDepth}
              model={model}
              onModelChange={handleModelChange}
            />
          )}

          {/* Loading View */}
          {!demoSessionLoading && !demoSessionError && view === 'loading' && (
            <div className="flex flex-col items-center justify-center min-h-screen px-4 pb-12 pt-28 relative z-10 animate-fade-in">
              <div className="glass-card w-full max-w-md p-10 text-center">
                <p className="text-zinc-500 text-sm font-semibold tracking-widest uppercase mb-2">
                  Processing your question
                </p>
                <p className="text-zinc-900 text-xl font-bold mb-6 leading-snug">
                  {questionTitle}
                </p>
                <Spinner />
              </div>
            </div>
          )}

          {/* Slides View */}
          {!demoSessionLoading && !demoSessionError && view === 'slides' && slides.length > 0 && shouldRenderChat && (
            <ChatView
              question={questionTitle}
              slides={slides}
              followUps={followUps}
              usedModel={usedModel}
              responseTimeMs={responseTimeMs}
              onFollowUp={(followUp) => handleGenerate(followUp, mode, depth, model)}
              onRestart={handleRestart}
            />
          )}

          {!demoSessionLoading && !demoSessionError && view === 'slides' && slides.length > 0 && !shouldRenderChat && (
            <div className="flex flex-col items-center justify-center min-h-screen px-4 pb-12 pt-28 relative z-10">
              {/* Header */}
              <div className="text-center mb-8 animate-fade-in">
                <div className="inline-flex items-center gap-2 glass-card-inner px-4 py-2 mb-4">
                  <span className="text-zinc-500 text-xs font-semibold tracking-widest uppercase">
                    Here's information
                  </span>
                </div>
                {(usedModel || Number.isFinite(responseTimeMs)) && (
                  <div className="mb-4 flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-500">
                    {usedModel && <span className="answer-telemetry">Answered by {getModelLabel(usedModel)}</span>}
                    {Number.isFinite(responseTimeMs) && (
                      <span className="answer-telemetry">{responseTimeMs} ms</span>
                    )}
                  </div>
                )}
                <h1 className="text-2xl md:text-3xl font-bold text-zinc-900 max-w-xl mx-auto leading-snug">
                  {questionTitle}
                </h1>
              </div>

              {/* Slide Card */}
              <div className="w-full max-w-2xl">
                <SlideCard
                  key={`slide-${currentSlide}`}
                  slide={slides[currentSlide]}
                  index={currentSlide}
                  total={slides.length}
                  direction={direction}
                  followUps={followUps}
                  onFollowUp={(followUp) => handleGenerate(followUp, mode, depth, model)}
                />
              </div>

              {/* Navigation */}
              <NavigationControls
                current={currentSlide}
                total={slides.length}
                onPrev={handlePrev}
                onNext={handleNext}
                onRestart={handleRestart}
              />

              {/* Back to home */}
              <button
                id="btn-back-home"
                onClick={handleRestart}
                className="mt-6 text-zinc-500 hover:text-zinc-900 text-sm font-medium transition-colors duration-200 flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Ask a new question
              </button>
            </div>
          )}
          {!demoSessionLoading && !demoSessionError && demoLimitReached && <DemoUpgradeCard />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/app" element={<ExplainerApp />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
