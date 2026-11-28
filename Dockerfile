FROM node:22-bookworm-slim AS web
WORKDIR /web
COPY package*.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY public ./public
RUN npm run build

FROM python:3.11-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends espeak-ng libgomp1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/requirements.lock ./requirements.lock
RUN pip install --no-cache-dir -r requirements.lock
COPY backend ./backend
COPY --from=web /web/dist ./dist
ENV MODEL_DIR=/models APP_DIST=/app/dist PYTHONUNBUFFERED=1 HF_HUB_DISABLE_TELEMETRY=1
EXPOSE 7860
CMD ["uvicorn","backend.app:app","--host","0.0.0.0","--port","7860","--no-access-log"]
