import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CFrameMark from '../components/CFrameMark';
import { registerUser } from '../services/api';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await registerUser(name, email, password);
      localStorage.setItem('clario_user', JSON.stringify(data));
      navigate('/profile');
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
          Join <span className="gradient-text">Clario</span>
        </h1>
        <p className="text-zinc-600 text-lg font-medium">
          Create an account to save your explanations
        </p>
      </div>

      <div className="glass-card w-full max-w-md p-8 animate-slide-up">
        <form onSubmit={handleRegister} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label className="text-zinc-700 text-sm font-semibold tracking-wide">
              Full Name
            </label>
            <input
              type="text"
              required
              className="input-field w-full px-5 py-3 text-base"
              placeholder="John Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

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
              minLength={6}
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
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-zinc-600 text-sm mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-zinc-900 hover:text-zinc-600 font-semibold transition-colors">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
