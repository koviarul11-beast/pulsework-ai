# Pulseworks Backend

Express REST API for the Pulseworks AI workspace. Tasks are stored in MongoDB and can be assigned to any free-text name or group.

## Setup

```sh
npm install
```

Copy `.env.example` to `.env`. Set `JWT_SECRET` to a random secret of at least 32 characters, for example by running `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. `MONGO_URI` can point to a local MongoDB instance or an Atlas connection string. `FRONTEND_ORIGIN` must be the exact origin of the authorized frontend (for example `http://localhost:5173`).

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` to enable uploads. Authenticated JPEG, PNG, WEBP, GIF, and PDF files up to 10 MB are uploaded to Cloudinary.

On successful startup, the terminal prints the connected database and API URL. If MongoDB is unavailable or the URI is invalid, the server reports the connection error and does not start listening.

## Run and test

```sh
npm start
npm test
```

The default API URL is `http://localhost:5000`. The frontend runs at `http://localhost:5173`.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Create an account with name, username, email, and password |
| POST | `/api/auth/login` | Sign in with username and password |
| POST | `/api/auth/logout` | Clear the HttpOnly authentication cookie |
| GET | `/api/auth/me` | Return the authenticated user |
| POST | `/api/ai/task-suggestion` | Generate a task suggestion (authenticated; limited to 100 requests per IP every 15 minutes) |
| POST | `/api/ai/summarize` | Generate a concise AI task summary |
| GET | `/api/users` | List users (Admin only) |
| GET, POST | `/api/teams` | View or create teams |
| GET, POST | `/api/projects` | View or create projects |
| GET | `/api/dashboard` | Return role-aware dashboard totals |

Task endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/tasks` | List tasks |
| GET | `/api/tasks/:id` | Get one task |
| POST | `/api/tasks` | Create a task |
| PUT | `/api/tasks/:id` | Replace a task |
| DELETE | `/api/tasks/:id` | Delete a task |

Upload endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/uploads` | Upload a file to Cloudinary and save its URL in MongoDB (multipart field: `file`) |

Each successful upload creates a metadata record in MongoDB's `uploads` collection, including its secure Cloudinary URL. Saving the task stores that URL and upload reference in the task document. Task pages use the URL for an image preview and attachment link.

Tasks require `title`, `description`, `assignee` (free text), `priority` (`Low`, `Medium`, `High`), `dueDate` (`YYYY-MM-DD`), and `status` (`Pending`, `In Progress`, `Completed`).

Task endpoints require the bearer token returned by registration or login. Tasks are scoped to their creating account. Passwords are stored as bcrypt hashes and never returned by the API; JWTs expire after seven days.

Helmet security headers are enabled for all responses. CORS permits only the configured frontend origin and the GET, POST, PUT, and DELETE methods. Browser preflight requests are handled by the CORS middleware.
