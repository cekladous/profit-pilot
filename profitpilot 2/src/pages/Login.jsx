import React, { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';

export default function Login() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const action = mode === 'signin' ? signIn : signUp;
    const { error } = await action(email, password);
    if (error) setError(error.message);
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-sand px-4">
      <div className="w-full max-w-sm">
        <h1 className="font-display text-3xl mb-1" style={{ color: '#2B2420' }}>Profit Pilot</h1>
        <p className="font-mono text-xs mb-8" style={{ color: '#8B7E6C' }}>
          {mode === 'signin' ? 'Welcome back, maker.' : 'Set up your shop.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="font-mono text-xs uppercase tracking-wide block mb-1" style={{ color: '#8B7E6C' }}>
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-line rounded px-3 py-2 font-mono text-sm bg-white"
            />
          </div>
          <div>
            <label className="font-mono text-xs uppercase tracking-wide block mb-1" style={{ color: '#8B7E6C' }}>
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-line rounded px-3 py-2 font-mono text-sm bg-white"
            />
          </div>

          {error && <p className="font-mono text-xs text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded font-mono text-sm text-white disabled:opacity-50"
            style={{ background: '#8B5E3C' }}
          >
            {loading ? 'Working…' : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <button
          onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
          className="font-mono text-xs mt-5 underline block mx-auto"
          style={{ color: '#8B7E6C' }}
        >
          {mode === 'signin' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
        </button>
      </div>
    </div>
  );
}
