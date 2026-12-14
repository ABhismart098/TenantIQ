FROM node:20-alpine

ENV NODE_ENV=production
WORKDIR /app

# sequelize-cli is used by the container startup migration command,
# so install production and development dependencies in this image.
COPY package*.json ./
RUN npm ci --include=dev && npm cache clean --force

COPY --chown=node:node . .

USER node

EXPOSE 4000
CMD ["npm", "start"]
