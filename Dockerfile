# ---- Stage 1: build the React client ----
FROM node:22-slim AS client-build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci -w client
COPY shared shared
COPY client client
RUN npm run build -w client

# ---- Stage 2: small runtime image with Express (Postgres via DATABASE_URL) ----
FROM node:22-slim AS runtime
ENV NODE_ENV=production \
    PORT=4000 \
    DB_PATH=/app/data/dead-keys.db \
    PGLITE_DIR=/app/data/pglite \
    CLIENT_DIST=/app/client/dist
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci -w server --omit=dev
COPY shared shared
COPY server/src server/src
COPY --from=client-build /app/client/dist client/dist
RUN mkdir -p /app/data && chown -R node:node /app/data
USER node

EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/src/index.js"]
