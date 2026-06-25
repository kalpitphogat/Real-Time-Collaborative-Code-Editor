FROM node:20-alpine

RUN apk add --no-cache dumb-init

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY src/ ./src/

EXPOSE 1234

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/index.js"]
