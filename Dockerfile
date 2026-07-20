# Dockerfile — universal deploy, so you're not locked to any one host.
# Works on Railway, Fly.io, Render (Docker), Google Cloud Run, or your own box.
#
#   docker build -t sturdybuddy .
#   docker run -p 3000:3000 --env-file .env sturdybuddy
#
# Node 22 is required so Jarvis Live's built-in WebSocket client exists.
FROM node:22-slim

# bcrypt builds a native addon — needs python + a compiler at install time.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install deps first for layer caching
COPY package*.json ./
RUN npm install --omit=dev

# App source
COPY . .

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# Run migrations (safe/no-op without DATABASE_URL), then start.
CMD ["sh", "-c", "npm run migrate && npm start"]
