FROM node:22-alpine

LABEL org.opencontainers.image.title="Fukno POP" \
      org.opencontainers.image.description="Montador STL para figuras de Pop! Yourself: marcador para el configurador, visor 3D, biblioteca local y exportación a STL" \
      org.opencontainers.image.source="https://github.com/Gredix42/fukno-pop" \
      org.opencontainers.image.licenses="PolyForm-Noncommercial-1.0.0"

WORKDIR /app
COPY server.js package.json ./
COPY public ./public
ENV PORT=8080 DATA_DIR=/data MAX_MB=80
RUN mkdir -p /data && chown -R node:node /data
USER node
EXPOSE 8080
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/api/figuras >/dev/null || exit 1
CMD ["node", "server.js"]
