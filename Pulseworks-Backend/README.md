# Pulseworks Backend

Express REST API for employee management. MongoDB must be available before the server starts. Employee data is currently held in memory and resets when the server restarts.

## Setup

```sh
npm install
```

Copy `.env.example` to `.env` if you need to change the defaults. `MONGO_URI` can point to a local MongoDB instance or an Atlas connection string. `FRONTEND_ORIGIN` must be the exact origin of the authorized frontend (for example `http://localhost:5173`).

On successful startup, the terminal prints `MongoDB connected: Pulsework-ai` followed by the API URL. If MongoDB is unavailable or the URI is invalid, the server reports the connection error and does not start listening.

## Run and test

```sh
npm start
npm test
```

The default API URL is `http://localhost:5000`.

## Employee endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/employees` | List employees |
| GET | `/api/employees/:id` | Get one employee |
| POST | `/api/employees` | Create an employee (`name`, `email`) |
| PUT | `/api/employees/:id` | Replace an employee's `name` and `email` |
| DELETE | `/api/employees/:id` | Delete an employee |

Helmet security headers are enabled for all responses. CORS permits only the configured frontend origin and the GET, POST, PUT, and DELETE methods. Browser preflight requests are handled by the CORS middleware. CORS controls browser access; it does not replace API authentication.
