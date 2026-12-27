FROM node:20-slim

# Install fonts for crisp SVG -> WebP (.brat sticker) rendering, ffmpeg for media, and git for npm dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    fontconfig \
    fonts-dejavu-core \
    fonts-liberation \
    fonts-noto-color-emoji \
    ffmpeg \
    git \
    python3 \
    curl \
    && fc-cache -fv \
    && rm -rf /var/lib/apt/lists/* \
    && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
    && chmod a+rx /usr/local/bin/yt-dlp

WORKDIR /app

# Install dependencies first for faster layer caching
COPY package*.json ./
RUN npm install --omit=dev

# Copy bot source code
COPY . .

# Automatically organize files if uploaded flat to GitHub root on mobile
RUN mkdir -p src/commands public auth_info data tmp && \
    for f in bot.js brat.js menu.js prayer.js registry.js store.js; do \
      [ -f "$f" ] && mv -f "$f" src/ || true; \
    done && \
    for f in game.js group.js main.js minecraft.js music.js owner.js sticker_fun.js tools.js; do \
      [ -f "$f" ] && mv -f "$f" src/commands/ || true; \
    done && \
    for f in index.html menu.jpg sholat_bg.jpg; do [ -f "$f" ] && mv -f "$f" public/ || true; done

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["npm", "start"]
