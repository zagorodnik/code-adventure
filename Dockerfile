# ---------- 1. збірка клієнта ----------
FROM node:22-slim AS client
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# ---------- 2. сервер ----------
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
COPY server/package.json server/package-lock.json ./server/
# tsx потрібен для запуску TypeScript, тому ставимо й devDependencies
RUN cd server && npm ci --include=dev && npm cache clean --force
COPY server/ ./server/
COPY levels/ ./levels/
COPY --from=client /app/client/dist ./client/dist
EXPOSE 8080
CMD ["npm", "--prefix", "server", "start"]
