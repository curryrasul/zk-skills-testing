FROM node:22-alpine

WORKDIR /workspace/app

COPY app/package.json ./
RUN npm install

COPY app ./

EXPOSE 4184

CMD ["npm", "start"]

