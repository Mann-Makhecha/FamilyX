FROM node:20

# Create app directory
WORKDIR /usr/src/app

# Install app dependencies
COPY backend/package*.json ./backend/
RUN cd backend && npm install --omit=dev

# Bundle app source
COPY backend/ ./backend/
COPY admin-panel/ ./admin-panel/

# Create data directory for SQLite
RUN mkdir -p /usr/src/app/backend/data
# Set proper permissions
RUN chown -R node:node /usr/src/app

USER node

WORKDIR /usr/src/app/backend

# Expose port
EXPOSE 3000

# Start server
CMD [ "npm", "start" ]
