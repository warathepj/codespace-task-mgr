FROM node:24-alpine

ENV NODE_ENV=production \
    PORT=3000

WORKDIR /app

# Install production dependencies first for better layer caching.
# better-sqlite3 ships prebuilt binaries (including musl), so install scripts
# (node-gyp rebuild) are skipped and no compiler toolchain is needed.
COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev --ignore-scripts

COPY client ./client
COPY server/src ./server/src

# SQLite data directory. A named volume is mounted here by docker-compose so
# the database survives container recreation.
RUN mkdir -p /app/server/data && chown -R node:node /app/server/data

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health >/dev/null 2>&1 || exit 1

CMD ["node", "server/src/server.js"]
