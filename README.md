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

## Run with Docker

Build the full-stack image from the `Pulsework-ai` project directory:

```powershell
docker build -t pulseworks-ai .
```

Run it with a reachable MongoDB instance and a strong JWT secret:

```powershell
docker run --name pulseworks-ai -p 5000:5000 `
  -e NODE_ENV=production `
  -e PORT=5000 `
  -e MONGO_URI="your-mongodb-connection-string" `
  -e JWT_SECRET="your-random-secret-of-at-least-32-characters" `
  -e FRONTEND_ORIGIN="http://localhost:5000" `
  pulseworks-ai
```

Open `http://localhost:5000`. The same container serves the built frontend, API, and Socket.IO notifications. Set Cloudinary and Gemini environment variables as needed. Do not put production secrets in the image or commit them to the repository. MongoDB can run separately or be provided by MongoDB Atlas; `localhost` inside the container refers to the container itself.

## Deploy with Vercel

1. Import this `Pulsework-ai` project in Vercel.
2. Leave the framework preset as Vite. The included `vercel.json` installs the backend dependencies, builds the frontend, and routes `/api/*` to the Express serverless function.
3. Set these Vercel project environment variables:

   - `MONGO_URI` — MongoDB Atlas connection string
   - `JWT_SECRET` — random value of at least 32 characters
   - `FRONTEND_ORIGIN` — production Vercel URL, for example `https://pulsework-ai.vercel.app`
   - `VITE_API_URL=/api`
   - `NODE_ENV=production`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` when uploads are required
   - `GEMINI_API_KEY` when AI task suggestions are required

The cookie and API configuration are same-origin on Vercel. MongoDB Atlas Network Access must allow Vercel connections. The real-time Socket.IO notification server is not supported by Vercel's serverless functions; deploy the backend on a persistent Node host if live notifications must remain real-time.

## Deploy the backend to Render

The root `render.yaml` defines the backend as a persistent Render web service. In Render, create a **Blueprint** from the repository containing `Pulsework-ai/render.yaml`, then provide the Atlas `MONGO_URI` when prompted. Render generates `JWT_SECRET`; the frontend origin is preconfigured for the production Vercel URL. Add `GEMINI_API_KEY` and the Cloudinary credentials in the Render service environment if those features are needed.

After Render creates the service, copy its public URL (for example, `https://pulseworks-api.onrender.com`) and set the Vercel project's `VITE_API_URL` environment variable to `https://<your-render-service>.onrender.com/api`. Redeploy the Vercel frontend so the new API URL is included in its build. The Render backend supports the persistent Socket.IO connection.

In Atlas Network Access, allow connections from Render's outbound IP addresses when available; otherwise, `0.0.0.0/0` permits access from anywhere, so use a strong database password and a database user restricted to the application database.

## CI/CD

The GitHub Actions workflow at `.github/workflows/ci-cd.yml` runs on pull requests and pushes to `main`. It:

- installs and lints the React frontend
- builds the Vite frontend
- installs dependencies and runs the backend Node test suite
- builds the full-stack Docker image
- deploys the `main` branch to Vercel and Render after every CI job passes

To enable deployment, configure these repository secrets in GitHub under **Settings → Secrets and variables → Actions**:

- `VERCEL_TOKEN` — Vercel account token
- `VERCEL_ORG_ID` — Vercel organization ID
- `VERCEL_PROJECT_ID` — Vercel project ID
- `RENDER_DEPLOY_HOOK_URL` — deploy hook URL created in the Render service

Repository secrets are not required for pull request CI. A secret deployment step is skipped when its secret is absent. Configure the `production` GitHub environment to require an optional manual reviewer before production deployment.

Public registration creates an Employee account. To enable the first Admin, register that account and run `npm run make-admin -- your-username` from `backend/`. Admins can then grant Admin access to other accounts from `/admin/users`.

## API

- `GET /api/health` — API health check
- `/api/tasks` — task list and CRUD
- `POST /api/ai/task-suggestion` — draft task details with Gemini (requires authentication and `GEMINI_API_KEY`)

Registration and login create user accounts with bcrypt-hashed passwords and set a seven-day JWT in an HttpOnly cookie. Public signups are Employees; Admin access is granted by an existing Admin or the backend CLI. Admins manage users, teams, projects, and task assignments. Employees see assigned task details and update only their status; they can also see their team roster and the names of projects linked to their teams, but not other employees' task progress. Both roles can use Gemini-powered AI task suggestions and summaries; the API key stays in the backend environment. Browser code does not receive or store the JWT. Password reset is still frontend-only.

The task creation form includes an optional AI drafting helper. Describe a task, review the suggested fields, and submit it as usual.

## Frontend pages

- `/` — landing page
- `/login`, `/register`, `/forgot-password` — account UI
- `/admin` — Admin dashboard and task controls
- `/admin/users` — Admin-only account role and activation management
- `/admin/teams` — Admin-only team creation and membership management
- `/admin/projects` — Admin-only project creation and team assignment
- `/employee` — Employee dashboard for assigned tasks
- `/employee/team-projects` — Employee's team roster and linked project names
- `/tasks` — searchable and filterable task list
- `/tasks/new` — create a task
- `/tasks/:taskId` — task details and deletion
- `/tasks/:taskId/edit` — edit task details
