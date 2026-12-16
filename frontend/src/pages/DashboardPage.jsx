import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import '../App.css';

function formatCreatedAt(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';

  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function DashboardPage() {
  const { user, logout, authError } = useAuth();
  const navigate = useNavigate();
  const [longUrl, setLongUrl] = useState('');
  const [shortUrl, setShortUrl] = useState('');
  const [urls, setUrls] = useState([]);
  const [loadingUrls, setLoadingUrls] = useState(true);
  const [creatingUrl, setCreatingUrl] = useState(false);
  const [deletingUrlId, setDeletingUrlId] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [copiedUrlId, setCopiedUrlId] = useState(null);
  const [error, setError] = useState('');
  const [copiedCreatedUrl, setCopiedCreatedUrl] = useState(false);

  const refreshUrls = useCallback(async () => {
    setLoadingUrls(true);
    setError('');
    try {
      const currentUrls = await api.get('/api/urls/my-urls');
      setUrls(currentUrls);
    } catch (requestError) {
      setError(requestError.message || 'Unable to load your URLs.');
    } finally {
      setLoadingUrls(false);
    }
  }, []);

  useEffect(() => {
    refreshUrls();
  }, [refreshUrls]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setShortUrl('');
    setCopiedCreatedUrl(false);

    if (!longUrl.trim()) {
      setError('Please enter a URL.');
      return;
    }

    setCreatingUrl(true);
    try {
      const result = await api.post('/api/urls', { longUrl });
      setShortUrl(result.shortUrl);
      setLongUrl('');
      await refreshUrls();
    } catch (requestError) {
      setError(requestError.message || 'Failed to shorten URL.');
    } finally {
      setCreatingUrl(false);
    }
  }

  async function handleDelete(url) {
    if (!window.confirm(`Delete the short link ${url.shortCode}?`)) return;

    setError('');
    setDeletingUrlId(url.id);
    try {
      await api.delete(`/api/urls/${encodeURIComponent(url.id)}`);
      setUrls((currentUrls) => currentUrls.filter((item) => item.id !== url.id));
      await refreshUrls();
    } catch (requestError) {
      setError(requestError.message || 'Unable to delete this URL.');
    } finally {
      setDeletingUrlId(null);
    }
  }

  async function handleCopy(url) {
    try {
      await navigator.clipboard.writeText(url.shortUrl);
      setCopiedUrlId(url.id);
      window.setTimeout(() => setCopiedUrlId(null), 2000);
    } catch {
      setError('Unable to copy the short link. Copy it directly from the page.');
    }
  }

  async function handleCopyCreatedUrl() {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopiedCreatedUrl(true);
      window.setTimeout(() => setCopiedCreatedUrl(false), 2000);
    } catch {
      setError('Unable to copy the short link. Copy it directly from the page.');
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

  return (
    <div className="container dashboard-container">
      <main className="card dashboard-card">
        <header className="home-header">
          <div>
            <h1 className="title">URL Shortener</h1>
            <p className="subtitle">Your personal dashboard</p>
          </div>
          <div className="user-actions">
            <span className="user-name">Hello, {user.name}</span>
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
            <button type="submit" disabled={creatingUrl} className="submit-button">
              {creatingUrl ? 'Shortening...' : 'Shorten URL'}
            </button>
          </div>
        </form>

        {shortUrl && (
          <div className="result-container">
            <p className="result-text">
              Your short URL:{' '}
              <a href={shortUrl} target="_blank" rel="noopener noreferrer" className="short-link">
                {shortUrl}
              </a>
            </p>
            <button type="button" onClick={handleCopyCreatedUrl} className="copy-button">
              {copiedCreatedUrl ? 'Copied!' : 'Copy'}
            </button>
          </div>
        )}

        {(error || authError) && (
          <div className="error-banner" role="alert">
            {error || authError}
          </div>
        )}

        <section className="dashboard-urls" aria-labelledby="your-urls-title">
          <div className="section-heading">
            <h2 id="your-urls-title">Your shortened URLs</h2>
            <div className="section-actions">
              {!loadingUrls && <span>{urls.length} {urls.length === 1 ? 'link' : 'links'}</span>}
              <button
                type="button"
                onClick={refreshUrls}
                disabled={loadingUrls}
                className="refresh-button"
              >
                {loadingUrls ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>
          </div>

          {loadingUrls ? (
            <p className="dashboard-state" role="status">Loading your URLs...</p>
          ) : urls.length === 0 && !error ? (
            <p className="dashboard-state">You haven&apos;t shortened any URLs yet.</p>
          ) : urls.length > 0 ? (
            <ul className="url-list">
              {urls.map((url) => (
                <li className="url-item" key={url.id}>
                  <div className="url-details">
                    <a
                      className="url-original"
                      href={url.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {url.originalUrl}
                    </a>
                    <div className="url-metadata">
                      <span>Code: <code>{url.shortCode}</code></span>
                      <span>Created: {formatCreatedAt(url.createdAt)}</span>
                    </div>
                    <a
                      className="url-short-link"
                      href={url.shortUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {url.shortUrl}
                    </a>
                  </div>
                  <div className="url-item-actions">
                    <button
                      type="button"
                      onClick={() => handleCopy(url)}
                      className="copy-button"
                      aria-label={`Copy short link ${url.shortCode}`}
                    >
                      {copiedUrlId === url.id ? 'Copied!' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(url)}
                      disabled={deletingUrlId !== null}
                      className="delete-button"
                      aria-label={`Delete short link ${url.shortCode}`}
                    >
                      {deletingUrlId === url.id ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </main>
    </div>
  );
}

export default DashboardPage;
