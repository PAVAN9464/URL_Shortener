# URL Shortener

A URL-shortening application built with Node.js, Express, PostgreSQL, and a React frontend (powered by Vite). Users can create short links through a clean React web interface or via the JSON API, follow short links to their original destinations, and view per-link click analytics.
## Tech Stack

<p align="left">
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nodejs/nodejs-original.svg" width="50" height="50" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/express/express-original.svg" width="50" height="50" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/postgresql/postgresql-original.svg" width="50" height="50" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/javascript/javascript-original.svg" width="50" height="50" />
</p>
## Features

- **PostgreSQL Persistence:** Stores URLs and click counts in PostgreSQL.
- **URL Deduplication:** Reuses the existing short URL when the same validated destination is submitted again.
- **Automatic Initialization:** Creates the database table automatically when the backend server starts.
- **Secure Code Generation:** Generates eight-character, URL-safe codes from cryptographically random bytes using Base64URL encoding. The code is a random identifier and does not encode the original URL.
- **URL Validation:** Accepts only valid `http://` and `https://` URLs.
- **React Frontend:** Modern, responsive UI with one-click link copying, loading indicators, and error feedback.
- **Personal URL Dashboard:** Authenticated users can view, copy, and delete their own shortened URLs.
- **JSON API:** Full REST API endpoints to create short URLs and retrieve analytics.
- **Click Tracking & Redirects:** Redirects short URLs to original destinations and automatically increments click counts.
- **Health Check Endpoint:** Plain-text `/health` endpoint for monitoring.
- **Security:** Uses parameterized SQL queries to prevent SQL injection, and incorporates CORS headers for API access.

## Project Structure

```text
url_shortener/
├── README.md
├── package.json              # Root workspace convenience scripts
├── frontend/                 # React frontend application (Vite)
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js        # Configured with proxy for /api -> localhost:8080
│   └── src/
│       ├── components/       # Route guards
│       ├── context/          # Shared authentication state
│       ├── pages/            # Login, registration, and URL dashboard pages
│       ├── services/         # Cookie-enabled API client
│       ├── App.jsx           # React Router routes
│       ├── App.css           # Component styles (responsive)
│       ├── index.css         # Global base styling
│       └── main.jsx          # React DOM entry point
└── backend/                  # Express REST API & redirection service
    ├── .env                  # Local configuration; do not commit
    ├── .gitignore
    ├── package.json
    ├── server.js             # Express setup, CORS, and application startup
    ├── db.js                 # Compatibility export for the database pool
    ├── test-db.js            # Standalone PostgreSQL connection check
    ├── config/
    │   ├── db.js             # PostgreSQL connection pool
    │   └── init-db.js        # Database table initialization
    ├── routes/
    │   └── urlRoutes.js      # URL API route definitions
    ├── controllers/
    │   └── urlController.js  # HTTP request and response handling
    └── services/
        └── urlService.js     # URL validation and database operations
```

## Requirements

- Node.js (v18+) and npm
- PostgreSQL
- A PostgreSQL database for the application (the examples below use `url_shortener`)

## Configuration

Create or update `backend/.env` with your own PostgreSQL connection details:

```dotenv
DATABASE_URL=postgresql://YOUR_USERNAME:YOUR_PASSWORD@localhost:5432/url_shortener
```

Replace the placeholders with your local PostgreSQL username and password. Do not commit the `.env` file or paste credentials into source code. The backend `.gitignore` excludes `.env` and `node_modules/`.

The server listens on port `8080` in `backend/server.js`.

## Install and Run

### 1. Install Dependencies

Install dependencies for the backend and frontend:

```powershell
# In the root directory:
cd backend
npm install

cd ../frontend
npm install

cd ..
```

### 2. Start the Application

You can run both backend and frontend using the root `package.json` scripts:

* **Start Backend (Express API on port 8080):**
  ```powershell
  npm run dev:backend
  # Or: cd backend && npm run dev
  ```

* **Start Frontend (React / Vite on port 3000):**
  ```powershell
  npm run dev:frontend
  # Or: cd frontend && npm run dev
  ```

* **Access the Web App:**
  Open [http://localhost:3000](http://localhost:3000) in your browser. The Vite dev server proxies API calls (`/api/*`) directly to the backend at `http://localhost:8080`.

* **Build Frontend for Production:**
  ```powershell
  cd frontend
  npm run build
  ```

  <img width="509" height="296" alt="image" src="https://github.com/user-attachments/assets/9c713e57-55ef-4b7a-920c-75816e796e4e" />


## Database Schema

`backend/config/init-db.js` runs the following SQL at startup:

```sql
CREATE TABLE IF NOT EXISTS urls (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    original_url TEXT NOT NULL,
    user_id BIGINT,
    CONSTRAINT urls_user_id_original_url_key UNIQUE (user_id, original_url),
    short_code VARCHAR(12) NOT NULL UNIQUE,
    short_url TEXT NOT NULL,
    clicks INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

For an existing database, startup replaces the previous global `original_url` uniqueness constraint with per-user uniqueness. Existing short codes and anonymous URLs are retained.

Column meanings:

| Column | Meaning |
|---|---|
| `id` | Database-generated primary key |
| `original_url` | Validated destination URL |
| `user_id` | Owner account; `NULL` is retained for existing anonymous records |
| `short_code` | Unique code used in the short URL |
| `short_url` | Complete shortened URL returned to the user |
| `clicks` | Number of requests that reached the short-code redirect handler; starts at `0` |
| `created_at` | Time the record was created |

## HTTP Routes

### Backend Routes

| Method | Path | Behavior |
|---|---|---|
| `GET` | `/health` | Returns the text `Very good health` |
| `GET` | `/:shortCode` | Increments click count and redirects to the original destination URL |
| `POST` | `/api/urls` | **Authenticated.** Creates a short URL for the signed-in user or reuses that user's existing short URL |
| `GET` | `/api/urls/my-urls` | **Authenticated.** Lists only the signed-in user's URLs |
| `GET` | `/api/urls/:shortCode` | **Authenticated.** Returns analytics only when the URL belongs to the signed-in user |
| `PUT` | `/api/urls/:id` | **Authenticated.** Updates a URL only when it belongs to the signed-in user |
| `DELETE` | `/api/urls/:id` | **Authenticated.** Deletes a URL only when it belongs to the signed-in user |
| `POST` | `/api/auth/register` | Public. Registers an account |
| `POST` | `/api/auth/login` | Public. Logs in and sets an HttpOnly JWT cookie |
| `POST` | `/api/auth/logout` | Public. Clears the authentication cookie |
| `GET` | `/api/auth/me` | **Authenticated.** Returns the signed-in user's profile |

Authentication accepts the HttpOnly `token` cookie set by login or an `Authorization: Bearer <token>` header. The API derives URL ownership from the verified token; URLs owned by another user are returned as not found. Short-link redirection and `/health` remain public.

### JSON API Examples

#### Create a Short URL

```http
POST /api/urls
Content-Type: application/json
Authorization: Bearer <token>
```

Request body:

```json
{
  "longUrl": "https://example.com/articles/hello"
}
```

Successful response: **201 Created** for a new URL, or **200 OK** when the URL already exists. Both responses use the same URL object:

```json
{
  "id": "1",
  "originalUrl": "https://example.com/articles/hello",
  "shortCode": "AbCdEf12",
  "shortUrl": "http://localhost:8080/AbCdEf12",
  "clicks": 0,
  "createdAt": "2026-11-01T12:00:00.000Z"
}
```

#### Get URL Analytics

```http
GET /api/urls/:shortCode
Authorization: Bearer <token>
```

Example:

```http
GET http://localhost:8080/api/urls/AbCdEf12
```

Successful response: **200 OK** (returns URL object with current `clicks` count).

#### Follow a Short URL

```http
GET /:shortCode
```

For a known code, the server increments `clicks` and returns an HTTP redirect to the destination URL. For an unknown code, it returns **404 Not Found**.

## Functions and Responsibilities

### Frontend (`frontend/`)

- **`src/App.jsx`**: State management for URL shortening form, API request handling, loading state, error alerts, and short link presentation with copy-to-clipboard functionality.
- **`src/App.css` & `src/index.css`**: Flexbox centering (both horizontal and vertical), responsive layout, and modern styling.
- **`vite.config.js`**: Vite configuration containing reverse-proxy routing for `/api` to avoid CORS issues during development.

### Backend (`backend/`)

- **`server.js`**: Initializes Express, configures CORS middleware, mounts `/api/urls`, registers `/health` and `/:shortCode` redirect handler, and starts the server after database verification.
- **`config/db.js`**: PostgreSQL connection pool connected via `DATABASE_URL`.
- **`config/init-db.js`**: Database table initialization script executed at startup.
- **`routes/urlRoutes.js`**: Express router routing `POST /` to `createShortUrl` and `GET /:shortCode` to `getAnalytics`.
- **`controllers/urlController.js`**: Request handlers for creating short links, retrieving analytics, and redirecting short codes.
- **`services/urlService.js`**: URL validation (`parseOriginalUrl`), cryptographic random code generation (`crypto.randomBytes`), database queries, and click incrementing.
- **`db.js` & `test-db.js`**: DB exports and standalone connection verification script.

## Current Limitations

- Authentication is planned (JWT-based), but user accounts are not yet attached to links.
- The server port is currently fixed at `8080` in `server.js`.
