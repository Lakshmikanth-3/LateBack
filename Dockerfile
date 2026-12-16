# The web app and the worker in one container. Starts with simulated payments; no Fiber nodes inside.
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production FIBER_MODE=simulated
EXPOSE 3000
CMD ["node", "scripts/host.ts"]
