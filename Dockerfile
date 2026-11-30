FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server.js ./server.js
COPY PL ./PL
COPY BLL ./BLL
COPY DAL ./DAL
COPY swagger ./swagger
COPY utils ./utils
EXPOSE 3000
ENV NODE_ENV=production
CMD ["node", "server.js"]
