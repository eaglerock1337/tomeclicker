# ---------- Build ----------
# Build on the runner's native platform: the output is static HTML/JS and is
# identical for every target, so only the nginx stage needs to be per-arch.
# Running npm under QEMU arm64 emulation intermittently dies with SIGILL and
# hangs the job (v0.5.0 deploy, 2026-12-12).
FROM --platform=$BUILDPLATFORM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .

# Accept version as build arg (the release's tag; without it, package.json's old one)
ARG APP_VERSION
ENV NODE_ENV=production
ENV APP_VERSION=${APP_VERSION}

RUN npm run prepare
RUN npm run build

# ---------- Runtime ----------
FROM nginxinc/nginx-unprivileged:alpine
COPY --from=builder /app/build /usr/share/nginx/html
COPY docker/static-files.conf /etc/nginx/conf.d/static-files.conf
