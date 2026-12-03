# Pulseworks AI

Pulseworks AI is a React/Vite workspace frontend with an Express and MongoDB backend. The backend persists tasks; tasks can be assigned to a free-text name or group.

## Project layout

- `src/` — React application and shared client utilities
- `backend/` — Express API, MongoDB models, validation, and tests
- `public/` — static frontend assets

## Run locally

You need Node.js and a MongoDB server (local MongoDB or MongoDB Atlas).

1. Start or provision MongoDB. For Atlas, create a database user and allow the development machine's IP in Network Access.
2. Configure and start the backend in one terminal:

   ```powershell
   Set-Location .\backend
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```

   Edit `backend\.env`, set `JWT_SECRET` to a random secret of at least 32 characters (generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`), and set `MONGO_URI` to your MongoDB connection string when not using the local default. To enable AI task drafts, add a Gemini API key as `GEMINI_API_KEY`; create one in [Google AI Studio](https://aistudio.google.com/apikey). Keep this key in the backend environment only. The API listens on `http://localhost:5000`.
3. Configure and start the frontend in another terminal from this project folder:

   ```powershell
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```

   The frontend uses `VITE_API_URL` from `.env` and defaults to `http://localhost:5000/api`.

Run backend tests with `Set-Location .\backend; npm test`. Run frontend checks from the project folder with `npm run lint` and `npm run build`.

## API

- `GET /api/health` — API health check
- `/api/tasks` — task list and CRUD
- `POST /api/ai/task-suggestion` — draft task details with Gemini (requires authentication and `GEMINI_API_KEY`)

Registration and login create user accounts with bcrypt-hashed passwords and return a seven-day JWT. Task routes require that token and each account only sees its own tasks. Password reset is still frontend-only.

The task creation form includes an optional AI drafting helper. Describe a task, review the suggested fields, and submit it as usual.

## Frontend pages

- `/` — landing page
- `/login`, `/register`, `/forgot-password` — account UI
- `/dashboard` — workspace overview and task summary
- `/tasks` — searchable and filterable task list
- `/tasks/new` — create a task
- `/tasks/:taskId` — task details and deletion
- `/tasks/:taskId/edit` — edit task details
