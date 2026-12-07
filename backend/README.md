# Pulseworks Backend

Express REST API for the Pulseworks AI workspace. Admins manage users, teams, projects, and task assignments. Employees see their own assigned tasks, their team roster, and project names linked to their teams; peer task details and progress remain private.

## Setup

```sh
npm install
```

Copy `.env.example` to `.env`. Set `JWT_SECRET` to a random secret of at least 32 characters, for example by running `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. `MONGO_URI` can point to a local MongoDB instance or an Atlas connection string. `FRONTEND_ORIGIN` must be the exact origin of the authorized frontend (for example `http://localhost:5173`).

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` to enable uploads. Authenticated JPEG, PNG, WEBP, GIF, and PDF files up to 10 MB are uploaded to Cloudinary.

On successful startup, the terminal prints the connected database and API URL. If MongoDB is unavailable or the URI is invalid, the server reports the connection error and does not start listening.

New registrations are Employees and cannot grant themselves Admin access. To initialize the first administrator, register that account, then run this command from `backend/`:

```sh
npm run make-admin -- your-admin-username
```

Only an Admin can later change user roles. Promotion is a local database operation and is not exposed as an API endpoint.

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
| POST | `/api/ai/task-suggestion` | Authenticated AI task suggestion (limited to 100 requests per IP every 15 minutes) |
| POST | `/api/ai/summarize` | Authenticated concise AI task summary |
| GET, PUT, DELETE | `/api/users` and `/api/users/:id` | Admin-only user management |
| GET | `/api/teams` | Admin sees all teams; Employees see only their own team roster |
| POST, PUT, DELETE | `/api/teams` | Admin-only team management |
| GET | `/api/projects` | Admin sees all project data; Employees see project names linked to their teams |
| POST, PUT, DELETE | `/api/projects` | Admin-only project management |
| GET | `/api/dashboard` | Return role-aware dashboard totals |

Task endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/tasks` | List tasks |
| GET | `/api/tasks/:id` | Get one task |
| POST | `/api/tasks` | Admin creates and assigns a task |
| PUT | `/api/tasks/:id` | Admin edits task; assigned Employee updates status only |
| DELETE | `/api/tasks/:id` | Admin-only task deletion |

Upload endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/uploads` | Admin-only upload to Cloudinary (multipart field: `file`) |

Each successful upload creates a metadata record in MongoDB's `uploads` collection, including its secure Cloudinary URL. Saving the task stores that URL and upload reference in the task document. Task pages use the URL for an image preview and attachment link.

Tasks require `title`, `description`, `assignee`, an active Employee `assignedTo` ID, `priority` (`Low`, `Medium`, `High`), `dueDate` (`YYYY-MM-DD`), and `status` (`Pending`, `In Progress`, `Completed`). Task creation accepts optional `team` and `project` IDs.

## Role permissions

| Action | Admin | Employee |
| --- | --- | --- |
| View users | All | No |
| View teams | All | Own team names and member names only |
| View projects | All project details and progress | Names linked to own teams only |
| Create, edit, or delete teams/projects | Yes | No |
| Change roles or user accounts | Yes | No |
| View tasks | All tasks | Tasks explicitly assigned to them |
| Create and assign tasks | Yes | No |
| Update tasks | All task fields | Status only, on assigned tasks |
| Delete tasks/projects | Yes | No |
| Use AI task suggestions/summaries | Yes | Yes |

AI task suggestions and summaries are available to all authenticated users; the API key remains on the backend in `GEMINI_API_KEY`. Uploads and team/project writes are Admin-only. Employee team and project reads are scoped to active team membership and exclude project status/progress. Unauthorized role access returns `403`; teams and projects outside an Employee's scope and tasks outside their assignments return `404`. The login role selector is verified against the account's stored role; it does not grant access.

Registration and login set an HttpOnly `pulseworks_token` cookie; the JWT is not returned in JSON or exposed to frontend JavaScript. Browser requests use credentials. The API also accepts bearer tokens for compatible non-browser clients that already have a valid JWT. Passwords are stored as bcrypt hashes and never returned by the API; JWTs expire after seven days.

Helmet security headers are enabled for all responses. CORS permits only the configured frontend origin and the GET, POST, PUT, and DELETE methods. Browser preflight requests are handled by the CORS middleware.
