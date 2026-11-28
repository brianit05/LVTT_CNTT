FROM node:20-alpine

ENV TZ=Asia/Ho_Chi_Minh

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

EXPOSE 5000

CMD ["npm", "start"]
