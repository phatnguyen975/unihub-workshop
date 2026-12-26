# syntax=docker/dockerfile:1

FROM node:24-alpine AS builder
WORKDIR /workspace

ARG VITE_API_BASE_URL=http://localhost
ARG VITE_STRIPE_PUBLISHABLE_KEY=""

ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_STRIPE_PUBLISHABLE_KEY=${VITE_STRIPE_PUBLISHABLE_KEY}

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN --mount=type=secret,id=web_env \
    if [ -f /run/secrets/web_env ]; then \
      set -a; \
      eval "$(tr -d '\r' < /run/secrets/web_env | grep -E '^[A-Za-z_][A-Za-z0-9_]*=')"; \
      set +a; \
    fi && \
    npm run build

FROM nginx:1.30-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /workspace/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
