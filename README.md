# Pulseworks AI

A laptop-focused team workspace prototype built with React, Vite, Tailwind CSS, and shadcn/ui-style components. The interface targets viewports at least 1024px wide; smaller screens use the desktop layout and may require horizontal scrolling.

## Run locally

```sh
npm install
npm run dev
```

Use `npm run build` to create a production build and `npm run lint` to run ESLint.

## Pages

- `/` — landing page
- `/login`, `/register`, `/forgot-password` — account flows
- `/dashboard` — workspace overview and team preview
- `/tasks` — searchable and filterable task list
- `/tasks/new` — create a task
- `/tasks/:taskId` — task details and deletion
- `/tasks/:taskId/edit` — edit task details

Task forms use React Hook Form and Zod validation. Tasks are stored in browser local storage and successful create/update submissions are logged to the browser console. The team directory is a sample Axios integration with JSONPlaceholder; it is not connected to a production backend.
