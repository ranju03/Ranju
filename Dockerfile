# Multi-stage build for production
FROM node:18-alpine AS server-build

WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --only=production
COPY server/ ./

FROM node:18-alpine AS client-build

WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Production image
FROM node:18-alpine

WORKDIR /app

# Copy server
COPY --from=server-build /app/server ./server

# Copy built client
COPY --from=client-build /app/client/.next ./client/.next
COPY --from=client-build /app/client/public ./client/public
COPY --from=client-build /app/client/package*.json ./client/

# Install serve for static files
RUN npm install -g serve

EXPOSE 5000 3000

# Start both services
CMD ["sh", "-c", "node server/server.js & serve -s client/.next -l 3000"]
