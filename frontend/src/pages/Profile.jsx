import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getUserHistory } from '../services/api';
import Spinner from '../components/Spinner';
import AuthenticatedHeader from '../components/AuthenticatedHeader';

function getStoredProfileUser() {
  try {
    return JSON.parse(localStorage.getItem('clario_user'));
  } catch {
    localStorage.removeItem('clario_user');
    return null;
  }
}

export default function Profile() {
  const [user] = useState(getStoredProfileUser);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate('/login');
    }
  }, [user, navigate]);

  useEffect(() => {
    if (!user) return;

    getUserHistory(user._id || user.id)
      .then((data) => {
        setHistory(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load history:', err);
        setLoading(false);
      });
  }, [user]);

  const handleLogout = () => {
    localStorage.removeItem('clario_user');
    navigate('/login');
  };

  const handleViewAgain = (item) => {
    navigate('/app', { state: { viewSlides: item } });
  };

  if (!user) return null;

  return (
    <div className="min-h-screen px-4 pb-12 pt-28 relative z-10">
      <AuthenticatedHeader user={user} onLogout={handleLogout} />
      <main className="flex flex-col items-center w-full max-w-4xl mx-auto">
        <div className="flex w-full items-center justify-between mb-10 animate-fade-in">
          <h1 className="text-3xl md:text-4xl font-extrabold text-zinc-900 leading-tight">Your Profile</h1>
          <Link to="/app" className="btn-primary px-4 py-2 text-sm tracking-wide flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            Ask Question
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full animate-slide-up">
          <div className="glass-card p-8 text-center h-fit md:col-span-1">
            <div className="w-24 h-24 bg-zinc-100 rounded-full flex items-center justify-center text-4xl font-extrabold text-zinc-900 mx-auto mb-5 border border-zinc-200">
              {user.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <h2 className="text-2xl font-bold text-zinc-900 mb-1">{user.name || 'User'}</h2>
            <p className="text-zinc-600 text-sm mb-6 bg-zinc-50 py-1 px-3 rounded-full inline-block border border-zinc-200">
              {user.email}
            </p>
          </div>

          <div className="glass-card p-6 md:col-span-2">
            <h3 className="text-xl font-bold text-zinc-900 mb-4 border-b border-zinc-200 pb-3 flex items-center gap-2">
              <svg className="w-5 h-5 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Your Explanations
            </h3>

            {loading ? (
              <div className="flex justify-center items-center py-12"><Spinner /></div>
            ) : history.length > 0 ? (
              <div className="flex flex-col gap-3 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                {history.map((item) => (
                  <div key={item._id} className="bg-white border border-zinc-200 rounded-xl p-4 hover:bg-zinc-50 transition-colors flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                    <div className="flex-1 min-w-0">
                      <h4 className="text-zinc-900 font-semibold truncate mb-1" title={item.question}>
                        {item.question}
                      </h4>
                      <p className="text-zinc-500 text-xs">
                        {new Date(item.createdAt).toLocaleDateString()} - {item.slides.length} slides
                      </p>
                    </div>
                    <button
                      onClick={() => handleViewAgain(item)}
                      className="btn-primary shrink-0 text-xs font-semibold py-2 px-4 rounded-lg transition-colors flex items-center gap-1"
                    >
                      View Again
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 bg-zinc-50 rounded-xl border border-zinc-200">
                <svg className="w-12 h-12 text-zinc-400 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <p className="text-zinc-700 font-medium">No explanations yet.</p>
                <p className="text-zinc-500 text-sm mt-1">Ask your first question to see it here!</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
