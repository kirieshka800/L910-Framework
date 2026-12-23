FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev --ignore-scripts --no-audit --no-fund
COPY tsconfig*.json ./
COPY shared ./shared
COPY src ./src
COPY web ./web
RUN npm run build \
 && mkdir -p /public \
 && cd web \
 && find . -type f ! -name '*.ts' -exec cp --parents '{}' /public/ ';'

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATA_DIR=/var/lib/l910
WORKDIR /app
COPY --from=build /app/dist/src ./dist/src
COPY --from=build /app/dist/web ./dist/web
COPY --from=build /public ./web
RUN mkdir -p /var/lib/l910 && chown node:node /var/lib/l910
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "require('node:http').get({hostname:require('node:os').hostname(),port:process.env.PORT,path:'/health/ready'},r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"
CMD ["node", "dist/src/server.js"]
