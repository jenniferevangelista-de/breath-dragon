# Breath Dragon live server: the web game + Presage SmartSpectra reading your camera.
# Runs on any Docker host (made for a Hugging Face Space). Needs one secret: PRESAGE_API_KEY.
FROM node:22-bookworm-slim
# software Vulkan: the Presage models run on the CPU here (no GPU needed)
RUN apt-get update && apt-get install -y --no-install-recommends libvulkan1 mesa-vulkan-drivers ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm install --no-save --no-audit --no-fund esbuild@0.25.12
COPY . .
RUN node scripts/build.js --web
RUN useradd -m dragon && chown -R dragon /app
USER dragon
ENV PORT=7860 MAX_FLIGHTS=3
EXPOSE 7860
CMD ["node", "server/live.mjs"]
