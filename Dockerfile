# The web app, the worker and both Fiber testnet nodes in one container, for one always-on machine.
# Keep /app/fiber (wallets and channel) and /app/data (orders) on a lasting disk. Never run the same wallets in two places.
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production
VOLUME ["/app/fiber", "/app/data"]
EXPOSE 3000
CMD ["node", "scripts/host.ts"]
