# 基础镜像都可以通过 .env 中的 NODE_IMAGE / GO_IMAGE / RUNTIME_IMAGE 替换成镜像源。
ARG NODE_IMAGE=node:22-alpine
ARG GO_IMAGE=golang:1.27-alpine
ARG RUNTIME_IMAGE=alpine:3.22

# 1) 构建前端：字体等静态资源会被打包进 dist/
FROM ${NODE_IMAGE} AS web
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# 2) 构建 Go 服务，并把 dist/ 与 content/photos/ 一起内嵌进二进制
FROM ${GO_IMAGE} AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
COPY --from=web /src/dist ./dist
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/sealbox .

# 3) 最小运行镜像：只保留二进制、证书、时区与非 root 用户
FROM ${RUNTIME_IMAGE}
RUN apk add --no-cache ca-certificates tzdata \
    && addgroup -S -g 10001 sealbox \
    && adduser -S -D -H -u 10001 -G sealbox sealbox \
    && mkdir -p /data \
    && chown sealbox:sealbox /data

WORKDIR /app
COPY --from=build /out/sealbox /app/sealbox

USER sealbox
ENV PORT=8080 \
    DATA_DIR=/data \
    APP_TIMEZONE=Asia/Shanghai \
    SEED_DEMO=true

EXPOSE 8080
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-8080}/api/health" >/dev/null || exit 1

ENTRYPOINT ["/app/sealbox"]
