import React, { useState } from 'react';
import './App.css';

function App() {
  const [longUrl, setLongUrl] = useState('');
  const [shortUrl, setShortUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setShortUrl('');
    setCopied(false);

    if (!longUrl.trim()) {
      setError('Please enter a URL.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/urls', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ longUrl }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to shorten URL');
      }

      setShortUrl(data.shortUrl);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!shortUrl) return;
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard API is restricted
      setCopied(false);
    }
  };

  return (
    <div className="container">
      <main className="card">
        <h1 className="title">URL Shortener</h1>
        <p className="subtitle">Paste your long link below to get a clean, short URL</p>

        <form onSubmit={handleSubmit} className="form">
          <label htmlFor="longUrl" className="label">
            Enter long URL
          </label>
          <div className="input-group">
            <input
              type="url"
              id="longUrl"
              name="longUrl"
              value={longUrl}
              onChange={(e) => setLongUrl(e.target.value)}
              placeholder="https://example.com"
              required
              className="url-input"
            />
            <button type="submit" disabled={loading} className="submit-button">
              {loading ? 'Shortening...' : 'Shorten URL'}
            </button>
          </div>
        </form>

        {error && <div className="error-banner">{error}</div>}

        {shortUrl && (
          <div className="result-container">
            <p className="result-text">
              Your short URL:{' '}
              <a
                href={shortUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="short-link"
              >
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

export default App;
