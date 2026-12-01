import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CFrameMark from '../components/CFrameMark';
import { loginUser } from '../services/api';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await loginUser(email, password);
      localStorage.setItem('clario_user', JSON.stringify(data));
      navigate('/app');
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Could not reach the server. Check that the backend is running on port 5000.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4 py-12 relative z-10">
      <div className="text-center mb-10 animate-fade-in">
        <Link to="/" className="auth-page-brand" aria-label="Clario home">
          <CFrameMark className="auth-page-brand-mark" />
          <span>clario</span>
        </Link>
        <h1 className="text-4xl md:text-5xl font-extrabold text-zinc-900 leading-tight mb-4">
          Welcome back to <span className="gradient-text">Clario</span>
        </h1>
        <p className="text-zinc-600 text-lg font-medium">
          Sign in to continue your learning journey
        </p>
      </div>

      <div className="glass-card w-full max-w-md p-8 animate-slide-up">
        <form onSubmit={handleLogin} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label className="text-zinc-700 text-sm font-semibold tracking-wide">
              Email Address
            </label>
            <input
              type="email"
              required
              className="input-field w-full px-5 py-3 text-base"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-zinc-700 text-sm font-semibold tracking-wide">
              Password
            </label>
            <input
              type="password"
              required
              className="input-field w-full px-5 py-3 text-base"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3">
              <p className="text-red-700 text-sm font-medium">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary relative w-full py-3 mt-2 text-base tracking-wide"
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-zinc-600 text-sm mt-6">
          Don't have an account?{' '}
          <Link to="/register" className="text-zinc-900 hover:text-zinc-600 font-semibold transition-colors">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
