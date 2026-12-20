# Multi-stage: Vite web + Node API/WS serving web/dist
FROM node:22-bookworm-slim AS web-build
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM node:22-bookworm-slim AS api-build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npx tsc

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=api-build /app/dist ./dist
COPY --from=web-build /app/web/dist ./web/dist
COPY public ./public
COPY docs ./docs
RUN mkdir -p data
EXPOSE 3000
CMD ["node", "dist/server.js"]
