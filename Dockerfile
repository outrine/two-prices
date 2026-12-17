FROM node:24-alpine
WORKDIR /app
COPY server.mjs LICENSE ./
COPY public ./public
ENV HOST=0.0.0.0 PORT=3080
EXPOSE 3080
USER node
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:3080/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","server.mjs"]
