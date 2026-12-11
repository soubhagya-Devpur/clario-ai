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
import {
  deleteUserHistoryItem,
  explainQuestion,
  getUserHistory,
  loginDemo,
  saveVerifiedAnswer,
} from './services/api';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';
import Landing from './pages/Landing';
import { CodeVerificationError, verifyGeneratedCode } from './utils/codeVerification';
import SharedExplanation from './pages/SharedExplanation';
import LearningProgress from './components/LearningProgress';
import { readLearningProgress, recordLearnedTopic } from './utils/learningProgress';
import { getTopicCategory, logLearningEvent } from './utils/analytics';
import ProductInfo from './pages/ProductInfo';

const DEMO_EMAIL = 'demo@clario.ai';
const DEMO_QUESTION_LIMIT = 5;

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('clario_user'));
  } catch {
    localStorage.removeItem('clario_user');
    return null;
  }
}

function getStoredModel() {
  const storedModel = localStorage.getItem('clario_model');
  return ['groq-fast', 'groq-reasoning', 'gemini-flash'].includes(storedModel)
    ? storedModel
    : 'groq-fast';
}

function getStoredPreference(key, allowedValues, fallback) {
  const value = localStorage.getItem(key);
  return allowedValues.includes(value) ? value : fallback;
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
  const [followUps, setFollowUps] = useState(() => (
    Array.isArray(historyItem?.followUps) ? historyItem.followUps : []
  ));
  const [currentSlide, setCurrentSlide] = useState(0);
  const [direction, setDirection] = useState('right');
  const [error, setError] = useState(null);
  const [questionTitle, setQuestionTitle] = useState(historyItem?.question || '');
  const [mode, setMode] = useState(historyItem?.mode === 'code' ? 'code' : 'explain');
  const [model, setModel] = useState(getStoredModel);
  const [depth, setDepth] = useState(() => getStoredPreference(
    'clario_depth',
    ['beginner', 'intermediate', 'advanced'],
    historyItem?.depth || 'intermediate',
  ));
  const [language, setLanguage] = useState(() => getStoredPreference(
    'clario_language',
    ['python', 'javascript', 'typescript', 'java', 'cpp', 'go'],
    'python',
  ));
  const [loading, setLoading] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState('Generating your explanation...');
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [learningProgress, setLearningProgress] = useState(readLearningProgress);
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
  const lastRequest = useRef(null);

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
    logLearningEvent('model_choice', { model: normalizedModel });
  };

  const handleDepthChange = (selectedDepth) => {
    if (!['beginner', 'intermediate', 'advanced'].includes(selectedDepth)) return;
    setDepth(selectedDepth);
    localStorage.setItem('clario_depth', selectedDepth);
  };

  const handleLanguageChange = (selectedLanguage) => {
    if (!['python', 'javascript', 'typescript', 'java', 'cpp', 'go'].includes(selectedLanguage)) return;
    setLanguage(selectedLanguage);
    localStorage.setItem('clario_language', selectedLanguage);
  };

  // Handle question generation
  const handleGenerate = async (
    question,
    selectedMode,
    selectedModel = model,
    selectedDepth = depth,
    selectedLanguage = language,
  ) => {
    if (isDemoUser && demoRemaining <= 0) return;
    lastRequest.current = { question, selectedMode, selectedModel, selectedDepth, selectedLanguage };
    const requestId = generationRequestId.current + 1;
    generationRequestId.current = requestId;
    setError(null);
    setLoadingPhase('Generating your explanation...');
    setMode(selectedMode);
    setQuestionTitle(question);
    setLoading(true);
    setView('loading');

    try {
      let data;
      let verificationFeedback = '';
      for (let attempt = 0; attempt < 2; attempt += 1) {
        data = await explainQuestion(
          question,
          userId,
          selectedMode,
          selectedModel,
          selectedDepth,
          selectedLanguage,
          verificationFeedback,
        );
        setLoadingPhase('Checking code and comparing the trace...');
        try {
          await verifyGeneratedCode(data.slides);
          break;
        } catch (verificationError) {
          if (!(verificationError instanceof CodeVerificationError)) throw verificationError;
          if (!verificationError.retryable || attempt === 1) throw verificationError;
          verificationFeedback = verificationError.message;
          setLoadingPhase('Regenerating a code sample that matches its trace...');
        }
      }
      if (requestId !== generationRequestId.current) return;
      let answerSaved = false;
      if (historyIdentity) {
        try {
          const saved = await saveVerifiedAnswer(historyIdentity, {
            question: data.question || question,
            slides: data.slides,
            followUps: data.followUps,
            mode: data.mode,
            depth: data.depth,
          });
          if (isDemoUser && Number.isInteger(saved.demoRemaining)) {
            updateDemoRemaining(saved.demoRemaining);
          }
          answerSaved = true;
        } catch (saveError) {
          console.error('Verified answer could not be saved to history:', saveError);
          setHistoryError('This answer was verified, but could not be saved to history.');
        }
      }
      if (isDemoUser && Number.isInteger(data.demoRemaining)) {
        updateDemoRemaining(data.demoRemaining);
      }
      if (requestId === generationRequestId.current) {
        setLearningProgress(recordLearnedTopic(question));
        logLearningEvent('topic_learned', {
          category: getTopicCategory(question),
          model: data.usedModel,
          depth: selectedDepth,
          language: selectedLanguage,
        });
        setQuestionTitle(data.question || question);
        setMode(data.mode === 'code' ? 'code' : 'explain');
        setSlides(data.slides);
        setFollowUps(Array.isArray(data.followUps) ? data.followUps : []);
        setCurrentSlide(0);
        setDirection('right');
        setActiveHistoryId(null);
        setView('slides');
      }
      if (answerSaved) await refreshHistory();
    } catch (err) {
      if (err?.response?.status === 403 && err.response.data?.code === 'DEMO_LIMIT_REACHED') {
        updateDemoRemaining(0);
        setError(null);
        setView('home');
        return;
      }
      if (requestId !== generationRequestId.current) return;
      logLearningEvent('request_error', { category: getTopicCategory(question) });
      const msg =
        (err instanceof CodeVerificationError ? err.message : null) ||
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

  const handleRetry = () => {
    if (!lastRequest.current || loading) return;
    const request = lastRequest.current;
    handleGenerate(
      request.question,
      request.selectedMode,
      request.selectedModel,
      request.selectedDepth,
      request.selectedLanguage,
    );
  };

  const handleSelectFollowUp = (questionText) => {
    const followUpQuestion = typeof questionText === 'string' ? questionText.trim() : '';
    if (!followUpQuestion || loading) return;
    logLearningEvent('follow_up_click', { category: getTopicCategory(followUpQuestion) });
    return handleGenerate(followUpQuestion, mode, model);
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
    if (isDemoUser && demoRemaining <= 0 && slides.length > 0) {
      setView('slides');
      setError(null);
      return;
    }
    if (loading) logLearningEvent('drop_off', { category: getTopicCategory(questionTitle) });
    generationRequestId.current += 1;
    setLoading(false);
    setSlides([]);
    setFollowUps([]);
    setCurrentSlide(0);
    setQuestionTitle('');
    setError(null);
    setActiveHistoryId(null);
    setInputResetKey((key) => key + 1);
    setView('home');
  };

  const handleHistorySelect = (item) => {
    generationRequestId.current += 1;
    setLoading(false);
    setSlides(Array.isArray(item.slides) ? item.slides : []);
    setFollowUps(Array.isArray(item.followUps) ? item.followUps : []);
    setQuestionTitle(item.question || '');
    setMode(item.mode === 'code' ? 'code' : 'explain');
    setCurrentSlide(0);
    setDirection('right');
    setError(null);
    setActiveHistoryId(item._id || null);
    setView('slides');
  };

  const handleHistoryDelete = async (item) => {
    if (!historyIdentity || !item?._id) return;
    try {
      await deleteUserHistoryItem(historyIdentity, item._id);
      setHistoryItems((items) => items.filter((savedItem) => savedItem._id !== item._id));
      if (activeHistoryId === item._id) handleRestart();
      setHistoryError('');
    } catch (deleteError) {
      console.error('Failed to delete saved question:', deleteError);
      setHistoryError('Could not delete this saved question. Please try again.');
    }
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
          onDelete={handleHistoryDelete}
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
            <LearningProgress progress={learningProgress} />
          )}

          {!demoSessionLoading && !demoSessionError && view === 'home' && !demoLimitReached && (
            <InputBox
              key={inputResetKey}
              onGenerate={handleGenerate}
              loading={loading}
              error={error}
              mode={mode}
              onModeChange={setMode}
              model={model}
              onModelChange={handleModelChange}
              depth={depth}
              onDepthChange={handleDepthChange}
              language={language}
              onLanguageChange={handleLanguageChange}
              onRetry={handleRetry}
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
                <Spinner message={loadingPhase} />
              </div>
            </div>
          )}

          {/* Slides View */}
          {!demoSessionLoading && !demoSessionError && view === 'slides' && slides.length > 0 && shouldRenderChat && (
            <ChatView
              question={questionTitle}
              slides={slides}
              followUps={followUps}
              onSelectFollowUp={handleSelectFollowUp}
              question={questionTitle}
              allSlides={slides}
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
                  onSelectFollowUp={handleSelectFollowUp}
                />
              </div>

              {/* Navigation */}
              {slides.length > 1 && (
                <NavigationControls
                  current={currentSlide}
                  total={slides.length}
                  onPrev={handlePrev}
                  onNext={handleNext}
                  onRestart={handleRestart}
                />
              )}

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
        <Route path="/share" element={<SharedExplanation />} />
        <Route path="/privacy" element={<ProductInfo page="privacy" />} />
        <Route path="/limits" element={<ProductInfo page="limits" />} />
        <Route path="/pricing" element={<ProductInfo page="pricing" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
