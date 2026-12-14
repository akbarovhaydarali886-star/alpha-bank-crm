FROM node:24-alpine

WORKDIR /app

COPY package.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

RUN npm --prefix backend install && npm --prefix frontend install

COPY backend ./backend
COPY frontend ./frontend

RUN npm run build

WORKDIR /app/backend
ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

CMD ["npm", "run", "start"]
