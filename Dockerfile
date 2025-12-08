# syntax=docker/dockerfile:1
FROM node:20.17.0-alpine AS base

ENV NODE_ENV=production
WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# Copy application code
#COPY . .

# Expose port
EXPOSE 3000

# Start the application
CMD ["node", "backend/server.js"]
