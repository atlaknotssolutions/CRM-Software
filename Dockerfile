# syntax=docker/dockerfile:1
FROM node:20-alpine

WORKDIR /app

# Copy package files first for better caching
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy rest of the code
COPY . .

EXPOSE 8001

CMD ["node", "server.js"]