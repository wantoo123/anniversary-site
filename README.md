<div align="center">

# Sealbox · 封信匣

一只封着火漆的信匣：把想说的话写成几封信，封进网页里，交给某个人一封一封拆开。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Go](https://img.shields.io/badge/Go-1.27%2B-00ADD8?logo=go&logoColor=white)](https://go.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-5FA04E?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)](Dockerfile)

[界面预览](#界面预览) · [功能特性](#功能特性) · [快速开始](#快速开始) · [Docker 部署](#docker-部署) 

</div>

<p align="center">
  <img src="docs/screenshots/cover-mobile.webp" width="300" alt="Sealbox · 封信匣手机端封面" />
</p>

收礼的人打开分享链接，先看到一只封了火漆的信封；按下火漆，匣子里躺着几封贴着编号火漆的信。挑一封拆开，信纸上有字、有照片、有点歌条；读完了放回匣中。其中几封可以封上未来的日期，到日子才启封。

它不只是一个前端模板：**Go + SQLite 后端、管理台和 React 前端被装进同一个可执行文件**。管理台与收信人看到的前台共用一套视觉语言，并可在「瓷青柔光 / 朱漆暗面」两套全站风格之间自由切换；部署时只需要一个二进制文件和一个数据目录。

## 界面预览

> 以下均为手机端（约 390px 宽）的实际页面截图。

| 入口页 | 匣中六封 | 信纸 · 正文、照片与点歌 |
| :---: | :---: | :---: |
| ![手机端入口页](docs/screenshots/landing-mobile.webp) | ![手机端匣中六封](docs/screenshots/box-mobile.webp) | ![手机端信纸](docs/screenshots/letter-mobile.webp) |
| **管理台 · 列表与风格设置** | **管理台 · 编辑器** | **朱漆暗面 · 封面** |
| ![手机端管理台列表](docs/screenshots/admin-mobile.webp) | ![手机端管理台编辑器](docs/screenshots/admin-editor-mobile.webp) | ![手机端朱漆暗面封面](docs/screenshots/lacquer-mobile.webp) |

## 功能特性

- **管理台 `/admin`** —— 用管理密码登录，新建、编辑、删除多个礼物盒；所有文案、信件、内容块和照片都在网页里管理，保存后立即生效。
- **全站风格切换** —— 管理台可选「瓷青柔光（Diffuse Gradient）」或「朱漆暗面（Lacquer）」，前台与管理台一起切换；选择保存在服务端，换设备同样生效。
- **按口令分享** —— 每只礼物盒有独立分享链接 `https://你的域名/#口令`。口令放在 `#` 后，不会出现在 HTTP 请求和 Referer 里。
- **服务器端拆信状态** —— 是否打开链接、是否进匣、每封信是否已读及已读时间都记录在 SQLite 中；同一链接换设备打开也会同步已拆进度。
- **进度可查可重置** —— 管理端列表显示「已拆 X / Y 封」与最近打开时间，编辑器里能看到每封信的已读时间；可以清空拆信记录，或更换分享链接让旧链接立刻失效。
- **日期锁在服务端生效** —— 未到启封日（按 `APP_TIMEZONE` 计算，默认 `Asia/Shanghai`）的信件，正文不会下发到前端；到日子后页面会自动刷新（最迟约 30 秒，回到页面时立即刷新）。
- **信纸内容块** —— 正文、引语、胶带照片、点歌条；支持上传 JPG / PNG / WebP / GIF（单张最大 10 MB），也支持填写外部图片地址。
- **完整的阅读体验** —— 口令入口页、加载 / 找不到 / 出错状态、封面、匣中、信纸三层动效；手机优先布局，尊重 `prefers-reduced-motion`。
- **单二进制部署** —— `npm run build` 后的 `dist/` 通过 `go:embed` 打进 Go 程序；SQLite 使用纯 Go 驱动 `modernc.org/sqlite`，无需 CGO。

## 技术栈

| 层级 | 技术 |
| --- | --- |
| 前端 | React 19 · TypeScript · Vite 8 · Motion · Phosphor Icons |
| 样式 | 手写 CSS 设计令牌与响应式布局；Noto Serif SC、EB Garamond、霞鹜文楷 |
| 后端 | Go 1.27 标准库 `net/http` |
| 数据库 | SQLite（`modernc.org/sqlite`，纯 Go 无 CGO） |
| 部署 | `go:embed` 单二进制 · Docker 多阶段构建（Alpine + 非 root 用户） |

## 快速开始

环境要求：**Go 1.27+**、**Node.js 22+**。

```bash
npm install
npm run build

# 本地体验（不设 ADMIN_PASSWORD 时会使用默认密码 sealbox-admin，并在启动日志里警告）
ADMIN_PASSWORD="换成你的强密码" go run .
```

Windows PowerShell：

```powershell
$env:ADMIN_PASSWORD="换成你的强密码"; go run .
```

启动后打开：

| 入口 | 地址 |
| --- | --- |
| 管理台 | <http://localhost:8080/admin> |
| 前台入口 | <http://localhost:8080/> |

首次启动会写入一只示例礼物盒（小满 / 见字如面，6 封信），方便直接体验完整流程。不想要示例内容时，首次启动前设置 `SEED_DEMO=false`。

> `dist/` 被 `.gitignore` 忽略，Go 程序在编译时需要 `dist/` 存在。克隆仓库后请先执行一次 `npm run build`，再执行 `go run .` 或 `go build`。

### 前端热更新开发

```bash
npm run build   # 先生成一次 dist，供 Go 内嵌编译
go run .        # 终端 1：API 与生产页 http://localhost:8080
npm run dev     # 终端 2：Vite 热更新 http://localhost:5173，/api 与 /uploads 代理到 8080
```

Vite 代理固定指向 `127.0.0.1:8080`；如果修改了 Go 的 `PORT`，请同步修改 `vite.config.ts`。

### 生产构建

```bash
npm run build
go build -o sealbox .

ADMIN_PASSWORD="换成你的强密码" DATA_DIR=/var/lib/sealbox ./sealbox
```

Windows 下使用 `go build -o sealbox.exe .`。

## Docker 部署

仓库提供多阶段 [Dockerfile](Dockerfile) 与 [docker-compose.yml](docker-compose.yml)：先构建前端，再把前端产物与示例照片内嵌进 Go 二进制，最终基于 Alpine 以非 root 用户（UID `10001`）运行；SQLite 数据库与上传图片保存在命名卷 `sealbox-data` 中。

```bash
cp .env.example .env
# 编辑 .env，至少把 ADMIN_PASSWORD 换成足够长的随机密码
docker compose up -d --build
docker compose logs -f sealbox
```

启动后访问 `http://服务器IP:8080/admin`（`HTTP_PORT` 可在 `.env` 中修改宿主机端口，容器内始终监听 `8080`）。镜像自带 `HEALTHCHECK`，会定时请求 `/api/health`。

常用命令：

```bash
docker compose ps
docker compose up -d --build   # 更新代码后重新构建并重启
docker compose down            # 停止并删除容器，保留数据卷
docker compose down -v         # 连同 sealbox-data 数据卷一起删除（清空所有内容与图片）
```

备份数据卷（先停服务，备份完成后恢复）：

```bash
docker compose stop sealbox
docker run --rm -v sealbox-data:/data -v "$PWD":/backup alpine tar czf /backup/sealbox-data.tar.gz -C /data .
docker compose start sealbox
```

不使用 Compose 时也可以直接运行镜像：

```bash
docker build -t sealbox .
docker run -d --name sealbox --restart unless-stopped \
  -p 8080:8080 -v sealbox-data:/data \
  -e ADMIN_PASSWORD='换成你的强密码' \
  sealbox
```

部署说明：

- 容器以 UID `10001` 运行。使用命名卷 `sealbox-data` 时权限会自动处理；如果改成宿主机目录绑定（例如 `./data:/data`），需要确保该目录对 UID `10001` 可写，例如 `sudo chown -R 10001:10001 ./data`。
- 如果前面还有 Nginx / Caddy 做 HTTPS，可把 Compose 的端口改为 `"127.0.0.1:${HTTP_PORT:-8080}:8080"` 只监听本机，并让代理传递 `X-Forwarded-Proto: https`。
- `SEED_DEMO` 只在数据卷为空的首次启动时生效；想重新生成示例礼物盒，需要清空数据卷或在管理台删除后重建。
- `.env` 已被 `.gitignore` 忽略；`.env.example` 是不含真实密码的模板。
- 如果 Docker Hub 拉取慢或超时，可以在 `.env` 里设置 `NODE_IMAGE`、`GO_IMAGE`、`RUNTIME_IMAGE` 指向可用的镜像源（`.env.example` 中有 DaoCloud 示例），然后重新执行 `docker compose up -d --build`。

## 使用管理台

1. 打开 `/admin`，输入 `ADMIN_PASSWORD` 登录。登录状态保存在 HttpOnly Cookie 中，有效期 7 天；修改 `ADMIN_PASSWORD` 后旧会话会全部失效。
2. 在礼物盒列表里点「新建礼物盒」，填写封面信息、匣中与收尾文案，再添加信件。
3. 每封信可以设置火漆印字、信封编号、启封日期和落款；在「信纸内容」里自由添加正文、引语、照片、点歌内容块，并调整顺序。
4. 点「封好并生成链接」后，编辑器顶部会出现分享链接 `https://你的域名/#口令`。复制发给对方即可。
5. 保存后编辑器会显示「收信进度」：已拆几封、是否打开过链接、是否进过匣、最近打开时间和每封信的已读时间。
6. 「更换分享链接」会让旧链接立刻失效并生成新口令（拆信记录保留）；「清空拆信记录」会把已读、已进匣和打开记录清零（链接不变）；「删除礼物盒」会永久删除所有内容与记录。

### 拆信状态的语义

- 进度按**礼物盒 / 分享链接**记录，不区分收礼人账号，也没有匿名访客隔离：任何拿到同一个链接的人，看到的是同一份拆信进度。
- 因此同一链接在手机、电脑上打开会同步进度；但把同一链接转发给其他人，对方也会看到同样的已读状态，并可以继续读信。如果要把同一只匣子分别送给不同的人，请分别创建礼物盒（或复制内容新建一只）。
- 「已打开链接」在页面成功加载礼物盒时记录；「已进匣」在按下封面火漆时记录；某封信被拆开时记录该信的已读时间（重复阅读不会覆盖第一次的时间）。
- 未到启封日的信只返回标题、编号、启封日期等信封信息，正文内容块不会离开服务器；但标题本身是可见的。日期锁约束的是仪式感与随手翻源码，不是强安全边界。

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `ADMIN_PASSWORD` | `sealbox-admin` | 管理台密码。生产环境必须设置；使用默认值时启动日志会警告 |
| `PORT` | `8080` | 监听端口；`ADDR` 存在时以 `ADDR` 为准 |
| `ADDR` | 空 | 完整监听地址，例如 `127.0.0.1:8080` |
| `DATA_DIR` | `./data` | 数据目录，存放 `sealbox.db` 和 `uploads/` |
| `APP_TIMEZONE` | `Asia/Shanghai` | 计算「今天」与启封日期的时区 |
| `SEED_DEMO` | `true` | 首次启动且没有任何礼物盒时，是否写入示例礼物盒 |

## 部署与数据

- **只需要持久化 `DATA_DIR`**：`sealbox.db`（SQLite 数据库）与 `uploads/`（上传的图片）。备份时建议先停服务，或使用 SQLite 的在线备份方式，同时复制 `uploads/`。
- **挂 HTTPS 反向代理**：Nginx / Caddy 等把域名转发到 Go 服务即可。反向代理请传递 `X-Forwarded-Proto: https`，这样登录 Cookie 会自动带上 `Secure`。
- **站点部署在域名根路径**：分享链接格式为 `https://域名/#口令`，前端资源与上传图片都从根路径 `/`、`/uploads/` 提供。
- **单实例运行**：SQLite 使用单连接串行写入，适合个人站点；不要同时启动多个进程共用同一个 `DATA_DIR`。
- 示例照片会在首次写入示例礼物盒时复制进 `DATA_DIR/uploads/`，之后删除示例礼物盒不影响管理台上传的图片。

## 隐私与安全边界

- 这是**单管理员**站点：只有一个管理密码，没有多用户、角色或注册功能。
- 分享链接就是访问凭证：口令为 12 位随机字符（约 59 bit），拿到链接即可阅读匣中已解锁的信件并共享同一份拆信进度。链接泄露时请在管理台「更换分享链接」。
- 拆信状态只能说明「这个链接被读到了哪里」，不能证明打开链接的人一定是收礼人本人。
- 管理登录有简单的内存限流（同一 IP 15 分钟内最多连续失败 10 次）；公开读信接口没有额外的访问频率限制。
- 上传接口仅管理员可用，只接受 JPG / PNG / WebP / GIF，最大 10 MB；不接受 SVG。上传后的文件通过 `/uploads/` 公开提供。
- 分享口令放在 `#` 后，不会发送到服务器；这也意味着微信等聊天工具抓取链接预览时看不到每只匣子的标题和导语，只会显示 `index.html` 里的站点通用标题。浏览器标签页标题会在加载后变成具体匣子的标题。
- 不要在公开仓库里提交 `data/` 或真实情话、照片；`.gitignore` 已忽略数据目录。

## 测试与检查

| 命令 | 说明 |
| --- | --- |
| `go test ./server` | 后端集成测试：鉴权、CRUD、日期锁、进度、上传、静态资源、风格设置 |
| `npm run lint` | ESLint |
| `npm run build` | 类型检查 + 前端生产构建 |

## 目录结构

```text
main.go                 Go 入口：嵌入 dist 与示例照片、启动 HTTP 服务
Dockerfile              多阶段构建：前端 → Go 二进制 → Alpine 运行镜像
docker-compose.yml      Compose 服务、端口、命名卷与健康检查
.env.example            Compose 环境变量模板（复制为 .env 后修改密码）
.dockerignore           Docker 构建上下文忽略列表
docs/screenshots/       README 手机端界面预览截图
server/
├─ server.go            配置、路由、静态文件与错误响应
├─ db.go                SQLite 打开与建表
├─ store.go             礼物盒 / 信件 / 拆信记录的数据访问
├─ auth.go              管理密码登录、会话 Cookie、登录限流
├─ admin.go             管理端接口
├─ public.go            公开接口与日期锁
├─ theme.go             全站风格设置的读取、校验与接口
├─ uploads.go           图片校验、保存与读取
├─ validation.go        字段修剪与校验
├─ seed.go              首次启动示例礼物盒
├─ types.go             JSON 数据结构
├─ server_test.go       后端集成测试
└─ theme_test.go        风格设置测试
content/
└─ photos/              示例礼物盒内置照片（仅首次启动使用）
src/
├─ App.tsx              按路径切换到前台或 /admin 管理台
├─ PublicApp.tsx        前台：口令解析、加载状态、拆信进度同步
├─ admin/               管理台：登录、列表、编辑器、内容块、确认框
├─ components/          封面、匣中、信封、信纸、火漆印等前台组件
├─ lib/                 API 客户端、类型、主题与工具
├─ styles/              设计令牌、前台/管理台样式与两套主题
└─ main.tsx
data/                   运行时生成（已忽略）：sealbox.db 与 uploads/
dist/                   前端构建产物（已忽略，编译 Go 前需要存在）
```

## 素材与致谢

- 示例照片（Unsplash License，经裁切与调色）：
  - `content/photos/tea-flowers.jpg`：Vee O
  - `content/photos/sparkler-woman.jpg`：Morgan Sessions
  - `content/photos/sparkler-hands.jpg`：Kelley Bozarth
  - `content/photos/bowl-hand.jpg`：Dominik Martin
  - `content/photos/sunset-sea.jpg`：Kelly Sikkema
- 字体：Noto Serif SC、LXGW WenKai（霞鹜文楷）、EB Garamond，均为 SIL Open Font License 1.1
- 图标：Phosphor Icons（MIT）

## 许可证

本项目代码以 [MIT](LICENSE) 许可发布。

如果这个项目帮你把想说的话送出去了，欢迎点个 ⭐。
