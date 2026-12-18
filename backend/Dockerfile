# Dockerfile de Producción — Docentia Backend + LibreOffice Headless (DOCX -> PDF fiel)
FROM node:22-bookworm-slim

# Instalar LibreOffice Writer + fuentes compatibles con Calibri (Carlito) y Arial (Liberation)
RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice-writer \
    fonts-crosextra-carlito \
    fonts-liberation \
    fonts-dejavu-core \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=10000
EXPOSE 10000

CMD ["node", "--max-old-space-size=450", "dist/index.js"]
