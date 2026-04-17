FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Không cần EXPOSE (vì không có port)

CMD ["node", "src/index.js"]