import { useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import api from './services/api';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import './App.css';

function AuthLoading() {
  return (
    <div className="container">
      <main className="card auth-card" role="status">Checking your session...</main>
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { user, initializing } = useAuth();
  if (initializing) return <AuthLoading />;
  return user ? children : <Navigate to="/login" replace />;
}

function GuestRoute({ children }) {
  const { user, initializing } = useAuth();
  if (initializing) return <AuthLoading />;
  return user ? <Navigate to="/" replace /> : children;
}

function HomePage() {
  const { user, logout, authError } = useAuth();
  const navigate = useNavigate();
  const [longUrl, setLongUrl] = useState('');
  const [shortUrl, setShortUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setShortUrl('');
    setCopied(false);

    if (!longUrl.trim()) {
      setError('Please enter a URL.');
      return;
    }

    setLoading(true);
    try {
      const result = await api.post('/api/urls', { longUrl });
      setShortUrl(result.shortUrl);
    } catch (requestError) {
      setError(requestError.message || 'Failed to shorten URL.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    setError('');
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Unable to log out. Please try again.');
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleCopy() {
    if (!shortUrl) return;
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Unable to copy the link. Copy it directly from the link above.');
    }
  }

  return (
    <div className="container">
      <main className="card">
        <header className="home-header">
          <div>
            <h1 className="title">URL Shortener</h1>
            <p className="subtitle">Paste your long link below to get a clean, short URL</p>
          </div>
          <div className="user-actions">
            <span className="user-name">{user.name}</span>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="logout-button"
            >
              {loggingOut ? 'Signing out...' : 'Log out'}
            </button>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="form">
          <label htmlFor="longUrl" className="label">Enter long URL</label>
          <div className="input-group">
            <input
              type="url"
              id="longUrl"
              name="longUrl"
              value={longUrl}
              onChange={(event) => setLongUrl(event.target.value)}
              placeholder="https://example.com"
              required
              className="url-input"
            />
            <button type="submit" disabled={loading} className="submit-button">
              {loading ? 'Shortening...' : 'Shorten URL'}
            </button>
          </div>
        </form>

        {(error || authError) && (
          <div className="error-banner" role="alert">{error || authError}</div>
        )}

        {shortUrl && (
          <div className="result-container">
            <p className="result-text">
              Your short URL:{' '}
              <a href={shortUrl} target="_blank" rel="noopener noreferrer" className="short-link">
                {shortUrl}
              </a>
            </p>
            <button type="button" onClick={handleCopy} className="copy-button">
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={<GuestRoute><LoginPage /></GuestRoute>}
      />
      <Route
        path="/register"
        element={<GuestRoute><RegisterPage /></GuestRoute>}
      />
      <Route
        path="/"
        element={<ProtectedRoute><HomePage /></ProtectedRoute>}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
