FROM node:20-slim

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .
RUN chmod +x wait-for-it.sh

EXPOSE 8080
CMD ["./wait-for-it.sh", "db", "1433", "--", "node", "server.js"]
