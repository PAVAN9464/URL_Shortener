# URL Shortener

A URL-shortening application built with Node.js, Express, PostgreSQL, and a React frontend powered by Vite. Users can register and sign in, create short links, and manage their own URLs from an authenticated dashboard. Short links redirect to their original destinations and track clicks.
## Tech Stack

<p align="left">
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nodejs/nodejs-original.svg" width="50" height="50" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/express/express-original.svg" width="50" height="50" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/postgresql/postgresql-original.svg" width="50" height="50" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/javascript/javascript-original.svg" width="50" height="50" />
</p>
## Features

- **PostgreSQL Persistence:** Stores URLs and click counts in PostgreSQL.
- **Per-user URL Deduplication:** Reuses a user's existing short URL when they submit the same validated destination again. Different users can shorten the same destination independently.
- **Automatic Initialization:** Creates the database table automatically when the backend server starts.
- **Secure Code Generation:** Generates eight-character, URL-safe codes from cryptographically random bytes using Base64URL encoding. The code is a random identifier and does not encode the original URL.
- **URL Validation:** Accepts only valid `http://` and `https://` URLs.
- **React Frontend:** Registration and login pages, protected routes, and a responsive URL dashboard with loading and error feedback.
- **Personal URL Dashboard:** Authenticated users can view, copy, and delete their own shortened URLs. The list refreshes after create and delete operations.
- **JWT Authentication:** Login uses an HttpOnly cookie; the frontend checks the current session on load and does not store JWTs in browser storage.
- **JSON API:** REST endpoints for account management and user-scoped URL operations.
- **Click Tracking & Redirects:** Redirects short URLs to original destinations and automatically increments click counts.
- **Health Check Endpoint:** Plain-text `/health` endpoint for monitoring.
- **Ownership and SQL safety:** URL management queries are scoped to the authenticated user and use parameterized SQL.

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
    ├── middlewares/
    │   └── authMiddleware.js # JWT verification and request identity
    ├── migrations/
    │   └── 001_create_users_and_add_user_id_to_urls.sql
    ├── routes/
    │   ├── authRoutes.js     # Registration, login, logout, and session endpoint
    │   └── urlRoutes.js      # Authenticated URL API route definitions
    ├── controllers/
    │   ├── authController.js # Authentication request handling
    │   └── urlController.js  # URL request and response handling
    └── services/
        ├── authService.js    # Registration, login, password hashing, and JWT creation
        └── urlService.js     # URL validation and owner-scoped database operations
```

## Requirements

- Node.js (v18+) and npm
- PostgreSQL
- A PostgreSQL database for the application (the examples below use `url_shortener`)

## Configuration

Create or update `backend/.env` with your own PostgreSQL connection details:

```dotenv
DATABASE_URL=postgresql://YOUR_USERNAME:YOUR_PASSWORD@localhost:5432/url_shortener
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=24h
```

Generate a secret locally, for example with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`, then set it as `JWT_SECRET`. Replace the database placeholders with your own PostgreSQL credentials. Never commit `.env` or paste secrets into source code. The backend `.gitignore` excludes `.env` and `node_modules/`.

The JWT lifetime defaults to 24 hours and can be changed with `JWT_EXPIRES_IN`. The authentication cookie is HttpOnly and has a 24-hour browser lifetime. In production, set `NODE_ENV=production` and serve the app over HTTPS so the cookie uses the `Secure` attribute.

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

The following is the logical final schema. `backend/config/init-db.js` creates the tables and constraints in startup order, adding `user_id` to an existing `urls` table without removing existing short links.

```sql
CREATE TABLE users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS urls (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    original_url TEXT NOT NULL,
    short_code VARCHAR(12) NOT NULL UNIQUE,
    short_url TEXT NOT NULL,
    clicks INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT urls_user_id_original_url_key UNIQUE (user_id, original_url)
);
```

The composite uniqueness constraint allows different users to shorten the same original URL while returning an existing link to the same user. Existing anonymous URL records are retained with a `NULL` `user_id`.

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
| `GET` | `/api/auth/me` | **Authenticated.** Validates the session and returns the signed-in user's profile |

Authentication accepts the HttpOnly `token` cookie set by login or an `Authorization: Bearer <token>` header. The React frontend sends cookies with requests. The API derives URL ownership from the verified token; URLs owned by another user are returned as not found. Short-link redirection and `/health` remain public.

### JSON API Examples

#### Register and log in

```http
POST /api/auth/register
Content-Type: application/json
```

```json
{
  "name": "Example User",
  "email": "user@example.com",
  "password": "example123"
}
```

Names must be 2–100 characters, emails must be valid, and passwords must be 8–128 characters with at least one letter and one number. Registration returns **409 Conflict** if the email is already in use.

```http
POST /api/auth/login
Content-Type: application/json
```

Login returns the user profile and sets the HttpOnly `token` cookie. The JWT itself is not returned in the JSON response. Use `POST /api/auth/logout` to clear the cookie. Logging out this way removes the browser's cookie; a copied JWT remains valid until its expiration because the backend does not maintain a token revocation list.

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

#### List, update, and delete your URLs

```http
GET /api/urls/my-urls
Authorization: Bearer <token>
```

The frontend normally authenticates these requests using the login cookie. The response is an array containing only the current user's URLs.

Update a URL by its ID; the existing short code is retained:

```http
PUT /api/urls/1
Content-Type: application/json
Authorization: Bearer <token>

{
  "longUrl": "https://example.com/updated"
}
```

Delete a URL by its ID:

```http
DELETE /api/urls/1
Authorization: Bearer <token>
```

An ID belonging to another user is treated as not found. Reusing an original URL already in your account during an update returns **409 Conflict**.

#### Follow a Short URL

```http
GET /:shortCode
```

For a known code, the server increments `clicks` and returns an HTTP redirect to the destination URL. For an unknown code, it returns **404 Not Found**.

## Functions and Responsibilities

### Frontend (`frontend/`)

- **`src/context/AuthContext.jsx`**: Restores the session through `/api/auth/me` and provides login, registration, and logout actions to the React app.
- **`src/components/ProtectedRoute.jsx` & `src/components/GuestRoute.jsx`**: Gate dashboard and authentication pages based on the restored session state.
- **`src/pages/DashboardPage.jsx`**: Creates links and lists, copies, and deletes the authenticated user's links.
- **`src/pages/LoginPage.jsx` & `src/pages/RegisterPage.jsx`**: Forms with validation and API error feedback.
- **`src/services/api.js`**: Fetch-based API client configured to include cookies.
- **`src/App.jsx`**: React Router route definitions.
- **`src/App.css` & `src/index.css`**: Responsive component and global styling.
- **`vite.config.js`**: Vite configuration containing reverse-proxy routing for `/api` to avoid CORS issues during development.

### Backend (`backend/`)

- **`server.js`**: Initializes Express, configures CORS middleware, mounts `/api/urls`, registers `/health` and `/:shortCode` redirect handler, and starts the server after database verification.
- **`config/db.js`**: PostgreSQL connection pool connected via `DATABASE_URL`.
- **`config/init-db.js`**: Database table initialization script executed at startup.
- **`middlewares/authMiddleware.js`**: Verifies the JWT and attaches the authenticated user identity to the request.
- **`routes/authRoutes.js` / `controllers/authController.js` / `services/authService.js`**: Account registration, login, logout, and the authenticated session endpoint.
- **`routes/urlRoutes.js` / `controllers/urlController.js` / `services/urlService.js`**: Authenticated user-scoped URL management, public short-link redirects, and owner-only API analytics.
- **`config/init-db.js`**: Initializes the users and URLs schema, including the user foreign key and per-user duplicate constraint.
- **`db.js` & `test-db.js`**: DB exports and standalone connection verification script.

## Current Limitations

- The server port is currently fixed at `8080` in `server.js`.
- Logout clears the browser cookie but does not revoke a JWT copied elsewhere; such a token remains usable until it expires.
