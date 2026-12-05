# CapsuLink

CapsuLink 是一个自托管的短链接与文件分享应用。它不只支持 URL，也可以把图片、视频、音频、HTML 或任意文件变成一个短小的 `CapsuShare link`。

- 前端：Vue `3.6.0-rc.18` + Vapor Mode + Vue Router 5 + Reka UI Vapor + Tailwind CSS 4
- 后端：Hono 4 + `@hono/node-server` + zod 4
- 数据库：LibSQL（`@libsql/client` 0.18），保存链接与文件元数据
- 文件：本地磁盘 `data/uploads`，按 SHA-256 去重
- 工具链：Vite+ `1.9.0`（Vite 8.4、Rolldown、Vitest 5、Oxlint、Oxfmt、tsrs 7.1）
- 类型检查：TypeScript `7.1.0-beta` + `@vue/content-mapper`；本机可选 plain-ptrs tsrs

## 功能

- 自定义短码；留空随机生成 6 位 `A-Z a-z 0-9`
- 可选转跳中继页
- 可选过期时间，或永不过期
- URL 短链直接跳转或经过 CapsuLink 中继页
- 图片、视频、音频在线预览；视频/音频支持 HTTP Range
- HTML 文件隔离预览，默认禁用脚本
- 任意文件下载
- 复制短链、结果卡片、成功/失败 toast
- 文件按内容哈希去重；过期链接惰性返回 `410`，可运行清理脚本
- 创建接口按 IP 限流；默认最大上传 100 MB

## 快速开始

```bash
pnpm install
pnpm db:migrate
pnpm dev
```

- Web: http://localhost:5173
- API: http://localhost:3001/api/health

`pnpm dev` 并行启动 Web 与 API。Vite 会把 `/api` 和 `/s/` 代理到 `127.0.0.1:3001`；开发环境默认 `PUBLIC_BASE_URL=http://localhost:5173`，所以生成出的短链可以直接在 5173 打开。

## 环境变量

复制 `.env.example` 为 `.env` 后按需修改。最重要的变量：

```env
PUBLIC_BASE_URL=http://localhost:5173   # 生成短链使用的公开 origin；生产必须改成真实域名
LIBSQL_URL=file:./data/capsulink.db
DATA_DIR=./data
MAX_UPLOAD_BYTES=104857600
HTML_PREVIEW_ALLOW_SCRIPTS=false
RATE_LIMIT_ENABLED=true
```

生产环境示例：

```env
NODE_ENV=production
PUBLIC_BASE_URL=https://link.example.com
LIBSQL_URL=file:/app/data/capsulink.db
DATA_DIR=/app/data
```

## 短链访问

统一使用：

```
https://your-domain/s/:code
```

- URL + 中继页开启：显示 CapsuLink 提示页，用户确认后跳转
- URL + 中继页关闭：`302` 直接跳转
- 文件 + 中继页开启：显示文件落地页、预览和下载按钮
- 文件 + 中继页关闭：图片/视频/音频直接 inline 返回，其他文件 attachment 下载
- HTML + 中继页关闭：直接返回 HTML，但默认 CSP 禁用脚本
- 过期：`410` 品牌错误页
- 不存在：`404` 品牌错误页

HTML 默认使用 CSP 隔离预览，脚本被禁用；如果需要交互式 HTML，可设置 `HTML_PREVIEW_ALLOW_SCRIPTS=true`，此时会使用 `sandbox="allow-scripts"` 的 iframe 和 CSP sandbox。

## API

| 方法   | 路径                | 说明                             |
| ------ | ------------------- | -------------------------------- |
| `POST` | `/api/links/url`    | JSON 创建 URL 短链               |
| `POST` | `/api/links/file`   | 原始二进制上传创建文件短链       |
| `GET`  | `/api/links/:code`  | 查询公开元数据                   |
| `GET`  | `/api/config`       | 上传限制、默认短码长度、公开域名 |
| `GET`  | `/s/:code`          | 短链入口                         |
| `GET`  | `/s/:code/go`       | 中继页确认跳转                   |
| `GET`  | `/s/:code/raw`      | 原始文件内容，支持 Range         |
| `GET`  | `/s/:code/download` | 强制下载                         |

创建 URL：

```bash
curl -X POST http://localhost:3001/api/links/url \
  -H 'Content-Type: application/json' \
  -d '{
    "url": "https://example.com",
    "code": "hello1",
    "interstitial": true,
    "expiresAt": null
  }'
```

上传文件：

```bash
curl -X POST 'http://localhost:3001/api/links/file?code=pixel1&interstitial=1' \
  -H 'Content-Type: image/png' \
  -H 'X-File-Name: pixel.png' \
  --data-binary @pixel.png
```

## 常用命令

```bash
pnpm dev                  # 并行启动前后端
pnpm build                # 构建 web 与 api
pnpm test                 # API + 前端纯函数测试
pnpm check                # Oxfmt + Oxlint
pnpm check:full           # Oxfmt + Oxlint + 本机 plain-ptrs tsrs
pnpm typecheck            # TypeScript 7.1 + Vue content mapper
pnpm typecheck:tsrs:local # 本机 plain-ptrs tsrs
pnpm db:migrate           # 执行 LibSQL 迁移
pnpm cleanup              # 删除过期链接、孤儿文件与旧临时文件
pnpm tsrs:build           # 重新编译 plain-ptrs tsrs
```

## 目录

```
apps/web                 Vue 3.6 RC + Vapor 前端
apps/api                 Hono + LibSQL 后端
apps/api/migrations      SQL 迁移
packages/shared          zod schema 与共享类型
data/                    本地 LibSQL 文件、uploads、tmp（gitignore）
```

## Docker

```bash
docker build -t capsulink .
docker run --rm -p 3001:3001 \
  -e PUBLIC_BASE_URL=https://link.example.com \
  -v "$PWD/data:/app/data" \
  capsulink
```

生产镜像由 Hono 托管 `apps/web/dist` 静态文件，`/s` 短链与 `/api` 由同一进程处理。

## 安全说明

- HTML 默认禁止脚本，并使用严格 CSP；开启脚本时使用 sandbox iframe
- SVG 通过 `<img>` 预览，不直接作为顶层脚本执行
- 任意文件强制 `Content-Disposition: attachment`
- 上传流式计数，超过 `MAX_UPLOAD_BYTES` 立即中止并清理临时文件
- 存储路径由服务端生成，不使用用户文件名拼接路径
- SQL 全部参数化
- 创建接口按 IP 限流；公开部署建议放在反向代理认证之后
- 不服务端抓取用户提交的 URL，避免 SSRF

## 已知限制

- Vue 3.6、Vapor、content mapper、Reka UI Vapor 都是预发布/实验性接口
- Vue Router 5 的 Vapor 入口仍会引入部分 VDOM runtime
- 本机 `vp check` 的 typeCheck 关闭；本机类型检查走 `pnpm check:full`
- Obscura 截图不会渲染 iframe 内容，HTML 落地页中的 iframe 在截图中可能空白；直接访问 `/s/:code/raw` 或关闭中继页可以验证 HTML 预览
- 首版没有登录/权限系统；公开部署需要自行加认证与更严格的配额
