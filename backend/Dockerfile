FROM node:22-bookworm
WORKDIR /app
COPY package*.json tsconfig.base.json ./
COPY backend/package.json backend/
COPY backend/prisma/schema.prisma backend/prisma/
COPY frontend/package.json frontend/
RUN npm ci --no-audit --no-fund --workspace backend --include-workspace-root
COPY backend backend
RUN npm run build -w backend
USER node
EXPOSE 3000
CMD ["node","backend/dist/src/server.js"]
