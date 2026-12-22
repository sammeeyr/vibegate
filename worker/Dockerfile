FROM node:22-alpine AS base
WORKDIR /app

# Non-root user for sandboxed execution
RUN addgroup -S scanner && adduser -S scanner -G scanner

COPY package.json ./
COPY worker/package.json ./worker/
COPY packages/core/package.json ./packages/core/

RUN npm install --workspace=worker --omit=dev

COPY packages/core ./packages/core
COPY worker ./worker

RUN npm run build --workspace=worker
USER scanner

CMD ["node", "worker/dist/index.js"]
