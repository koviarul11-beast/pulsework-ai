FROM node:22-alpine AS frontend-build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

FROM node:22-alpine AS production

ENV NODE_ENV=production
ENV PORT=5000

WORKDIR /app

COPY backend/package.json backend/package-lock.json ./backend/
RUN npm ci --omit=dev --prefix backend

COPY --chown=node:node backend ./backend
COPY --from=frontend-build --chown=node:node /app/dist ./dist

RUN mkdir -p /app/backend/logs && chown -R node:node /app/backend

WORKDIR /app/backend
EXPOSE 5000
USER node

CMD ["node", "server.js"]
