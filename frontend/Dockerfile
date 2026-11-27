FROM node:24-alpine
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && chown -R node:node /app

ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=5173
USER node
EXPOSE 5173
CMD ["npm", "run", "start"]
