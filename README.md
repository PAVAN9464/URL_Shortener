# URL Shortener

A URL-shortening application built with Node.js, Express, EJS, and PostgreSQL.
Users can create short links through a browser form or JSON API, follow short
links to their original destinations, and view per-link click analytics.

## Features

- Stores URLs and click counts in PostgreSQL.
- Creates the database table automatically when the server starts.
- Generates eight-character, URL-safe codes from cryptographically random bytes
  using Base64URL encoding. The code is a random identifier; it does not encode
  the original URL.
- Accepts only valid `http://` and `https://` URLs.
- Shows the generated short URL as a clickable link in the browser form.
- Provides a JSON API to create short URLs and retrieve their analytics.
- Redirects short URLs to their original destinations.
- Increments a URL's click count when its short URL is accessed.
- Provides a plain-text health-check endpoint.
- Uses parameterized SQL queries.

## Project structure

```text
url_shortener/
├── README.md
├── package-lock.json
├── views/
│   └── index.ejs
└── backend/
    ├── .env                  # Local configuration; do not commit
    ├── .gitignore
    ├── package.json
    ├── package-lock.json
    ├── server.js             # Express setup and application startup
    ├── db.js                 # Compatibility export for the database pool
    ├── test-db.js            # Standalone PostgreSQL connection check
    ├── config/
    │   ├── db.js              # PostgreSQL connection pool
    │   └── init-db.js         # Database table initialization
    ├── routes/
    │   └── urlRoutes.js       # URL API route definitions
    ├── controllers/
    │   └── urlController.js   # HTTP request and response handling
    └── services/
        └── urlService.js      # URL validation and database operations
```

`server.js` configures EJS to find templates in the workspace-level `views/`
directory. Run the Node.js commands in this guide from the `backend/` directory,
where the package manifest and backend `.env` file are located.

## Requirements

- Node.js and npm
- PostgreSQL
- A PostgreSQL database for the application (the examples below use
  `url_shortener`)

## Configuration

Create or update `backend/.env` with your own connection details:

```dotenv
DATABASE_URL=postgresql://YOUR_USERNAME:YOUR_PASSWORD@localhost:5432/url_shortener
```

Replace the placeholders with your local PostgreSQL username and password. Do
not commit the real `.env` file or paste credentials into source code. The
backend `.gitignore` excludes `.env` and `node_modules/`.

The project currently reads `DATABASE_URL` for the PostgreSQL connection. The
server listens on port `8080` in `server.js`; although a `PORT` key may exist in
`.env`, the current server implementation does not read it.

## Install and run

In PowerShell or a terminal, change to the backend directory:

```powershell
cd backend
npm install
npm start
```

For development with automatic restarts:

```powershell
npm run dev
```

The server creates the `urls` table before it starts listening. If database
initialization fails, it logs an error and does not start the HTTP server.
Successful startup prints:

```text
Listening on port 8080
```

Open [http://localhost:8080](http://localhost:8080) to use the web form.

## Database schema

`backend/config/init-db.js` runs the following SQL at startup:

```sql
CREATE TABLE IF NOT EXISTS urls (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    original_url TEXT NOT NULL,
    short_code VARCHAR(12) NOT NULL UNIQUE,
    short_url TEXT NOT NULL,
    clicks INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

Column meanings:

| Column | Meaning |
|---|---|
| `id` | Database-generated primary key |
| `original_url` | Validated destination URL |
| `short_code` | Unique code used in the short URL |
| `short_url` | Complete shortened URL returned to the user |
| `clicks` | Number of requests that reached the short-code redirect handler; starts at `0` |
| `created_at` | Time the record was created |

`IF NOT EXISTS` lets the application start repeatedly without trying to recreate
an existing table. The unique constraint on `short_code` is also enforced by
PostgreSQL, not just by application code.

## HTTP routes

### Browser pages and redirect

| Method | Path | Behavior |
|---|---|---|
| `GET` | `/` | Renders the URL-shortening form |
| `POST` | `/` | Reads the form's `longUrl`, stores it, and renders the shortened URL |
| `GET` | `/health` | Returns the text `Very good health` |
| `GET` | `/:shortCode` | Increments the click count and redirects to the original URL |

The form submits `application/x-www-form-urlencoded` data with a `longUrl`
field. After successful submission, the server renders the same page with the
short URL shown as a clickable link. Invalid form input currently receives a
JSON error response.

### JSON API

#### Create a short URL

```http
POST /api/urls
Content-Type: application/json
```

Request body:

```json
{
  "longUrl": "https://example.com/articles/hello"
}
```

Successful response: **201 Created**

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

The example values are illustrative; the actual code, ID, and timestamp are
generated at runtime. PostgreSQL's `BIGINT` ID is commonly returned by `pg` as a
string.

The short code is generated independently of the original URL using six
cryptographically random bytes encoded as Base64URL. If a generated code
already exists, the service tries again, up to five attempts. Submitting the
same original URL more than once creates a separate short link each time.

Invalid or missing URLs receive **400 Bad Request** with a JSON `error` field.
Unexpected server or database errors are logged and receive a generic **500
Internal Server Error** response.

#### Get URL analytics

```http
GET /api/urls/:shortCode
```

Example:

```http
GET http://localhost:8080/api/urls/AbCdEf12
```

Successful response: **200 OK**, using the same JSON fields as the create
response. Reading analytics does not increment the click count.

An unknown short code receives **404 Not Found** with a JSON `error` field.

#### Follow a short URL

```http
GET /:shortCode
```

For a known code, the server increments `clicks` and returns an HTTP redirect to
the original URL. For an unknown code, it returns **404 Not Found**.

## Testing with Postman

1. Start the server with `npm start` from `backend/`.
2. Create a URL with `POST http://localhost:8080/api/urls`. Select **Body →
   raw → JSON** and send:

   ```json
   {
     "longUrl": "https://example.com/articles/hello"
   }
   ```

   Confirm the response is `201 Created`, includes a `shortCode` and `shortUrl`,
   and has `clicks` set to `0`.
3. Request `GET http://localhost:8080/api/urls/<shortCode>`. Confirm analytics
   show `clicks: 0`.
4. Request `GET http://localhost:8080/<shortCode>`. Postman may follow the
   redirect automatically. To inspect the redirect response itself, turn off
   automatic redirect following in Postman's request settings.
5. Request the analytics endpoint again. The click count should now be `1`.
6. Try an invalid URL, such as `ftp://example.com`, in the create request. The
   server should return `400 Bad Request`.

You can also use a browser for the form at `http://localhost:8080/`, then open
the generated short URL to test its redirect.

## Functions and responsibilities

### `backend/server.js`

- Creates the Express application and configures EJS to use `../views`.
- Enables static files, JSON request bodies, and form-encoded request bodies.
- Mounts the URL API router at `/api/urls`.
- Defines the homepage and health-check routes.
- Delegates form submission and short-code redirects to the URL controller.
- `startServer()` awaits database initialization before listening on port 8080.
  If initialization fails, it logs the failure, closes the pool, and sets a
  failing process exit code.

### `backend/config/db.js`

- Loads environment variables from `backend/.env`.
- Requires `DATABASE_URL`; startup fails with an explicit error if it is
  missing.
- Creates and exports a shared PostgreSQL `Pool`.
- Logs unexpected idle-client pool errors.

### `backend/config/init-db.js`

- `initializeDatabase()` runs `CREATE TABLE IF NOT EXISTS urls ...`.
- Exports the async initializer for use before the HTTP server starts.

### `backend/routes/urlRoutes.js`

- Creates an Express router for API endpoints.
- Maps `POST /api/urls` to `createShortUrl`.
- Maps `GET /api/urls/:shortCode` to `getAnalytics`.

### `backend/controllers/urlController.js`

- `handleError(res, error)` returns validation errors as `400`, logs unexpected
  errors, and returns a generic `500` response for internal failures.
- `createShortUrl(req, res)` creates a URL through the service and returns JSON
  with status `201`.
- `createFromForm(req, res)` creates a URL through the same service and renders
  the homepage with the resulting short URL.
- `redirectShortUrl(req, res)` requests a redirect destination from the service;
  returns `404` if the short code does not exist.
- `getAnalytics(req, res)` returns the stored URL details or `404` for an
  unknown code.

### `backend/services/urlService.js`

- `invalidUrlError(message)` creates an error marked with HTTP status `400`.
- `parseOriginalUrl(value)` requires a non-empty URL, parses it with Node's
  `URL` class, allows only HTTP and HTTPS, and returns the normalized URL.
- `mapUrlRow(row)` converts PostgreSQL `snake_case` columns to API
  `camelCase` fields.
- `createUrl(longUrl, baseUrl)` validates the input, generates an eight-character
  URL-safe code from six cryptographically random bytes using
  `crypto.randomBytes` and Base64URL encoding, then inserts it into PostgreSQL.
  The code is a random identifier, not an encoding of the destination URL. It
  retries up to five times if the database reports a short-code collision.
- `redirectUrl(shortCode)` increments the matching record's click count and
  returns its original URL, or `null` if it was not found.
- `getUrlAnalytics(shortCode)` retrieves a record by code and returns a mapped
  object, or `null` if it was not found.

### `backend/db.js` and `backend/test-db.js`

- `db.js` re-exports `config/db.js` to keep older imports compatible.
- `test-db.js` runs `SELECT NOW()` to check database connectivity and closes its
  pool afterward. Run it from `backend/` with `node test-db.js`.

### `views/index.ejs`

Contains the HTML form for entering a long URL. If the server renders the page
with a `shortUrl`, the template displays it as a clickable link.

## How database queries work

All user-provided short codes and URLs are passed as PostgreSQL query
parameters (`$1`, `$2`, etc.), separate from the SQL text. This prevents input
from being interpreted as SQL syntax.

- **Create:** `INSERT ... RETURNING` stores the original URL, short code, and
  complete short URL, then returns the saved row. `ON CONFLICT (short_code) DO
  NOTHING` handles a rare random-code collision so the service can retry.
- **Redirect and count:** `UPDATE urls SET clicks = clicks + 1 ... RETURNING
  original_url` updates the count and obtains the redirect target in one
  database operation. An unknown code updates no rows.
- **Analytics:** `SELECT ... WHERE short_code = $1` retrieves the matching row
  without changing it.

## Current limitations

- The application has no user accounts, URL expiration, deletion, or rate
  limiting.
- Repeated submissions of the same original URL create independent short links;
  URL deduplication is not implemented.
- Analytics currently consist only of the total click count and creation time.
- The server port is currently fixed at `8080`; `PORT` is not yet read from
  `.env`.
- A deployment behind a reverse proxy may need Express `trust proxy` configured
  so generated short URLs use the correct external protocol and host.
- The package's default `npm test` script is a placeholder and does not run an
  automated test suite.
