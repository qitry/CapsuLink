# CapsuLink

CapsuLink 是一个运行在 Cloudflare Workers 上的短链接与访问分析应用。它把任意 URL 变成一个短小的 `CapsuShare link`，并提供带地图、地区、来源、浏览器、设备等数据的链接管理后台。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/qitry/CapsuLink)

- 前端：Vue `3.6.0-rc.18` + Vapor Mode + Vue Router 5 + Reka UI Vapor + Tailwind CSS 4
- Worker：Hono 4 + Cloudflare Workers
- 数据库：远程 LibSQL / Turso（`@libsql/client/web`）
- 缓存：Cloudflare KV，缓存链接元数据
- 分析：Cloudflare `request.cf` + `accesses` 表 + SVG 世界地图
- 工具链：Vite+ `1.9.0`、TypeScript `7.1.0-beta`、pnpm `12`

## 功能

- 自定义短码；留空随机生成 6 位 `A-Z a-z 0-9`
- 可选转跳中继页，默认关闭
- 可选过期时间，默认永不过期
- 链接管理：点击「新建链接」弹窗创建，支持搜索、分页、复制、打开、删除
- 可选访问 Token：设置 `ADMIN_TOKEN` 后，首页、创建接口和管理接口都需要先验证 Token
- 访问分析：访问总量、独立访客、今日访问、最近访问
- 访问分布：世界地图、国家/地区、地区、城市、来源、浏览器、操作系统、设备、链接、24 小时分布、每日趋势
- 访问明细：时间、短码、位置、大洲、时区、边缘节点、ASN/组织、来源、浏览器、系统、设备、路径、坐标
- 中英双语界面，HarmonyOS Sans SC + 鸿蒙图标字体
- 黑白灰、小圆角、无多余 tag 的极简界面
- 链接元数据 KV 缓存；创建接口按 IP 限流
- 每周 Cron Trigger 对 Turso 执行一次读写保活，避免免费数据库因长期不活跃被归档

## 一键部署到 Cloudflare

### 需要准备

1. 一个 Cloudflare 账号
2. 一个 Turso 账号和一个免费数据库
3. 一个 public GitHub 仓库（按钮会从仓库构建并部署）

### 推荐：用 Turso 获取免费数据库

Turso 提供免费额度的托管 LibSQL 数据库，适合个人项目和小流量部署。额度以 [Turso 官网](https://turso.tech/) 为准。

```bash
# 安装 Turso CLI
curl -sSfL https://get.tur.so/install.sh | bash

# 注册 / 登录
turso auth signup

# 创建数据库
turso db create capsulink

# 获取数据库 URL
turso db show capsulink --url

# 创建数据库 token
turso db tokens create capsulink
```

记下输出的 `libsql://...` URL 和 token，后面部署时需要。

### 点击部署

点击页面顶部的 **Deploy to Cloudflare** 按钮，Cloudflare 会：

1. 把仓库克隆到你的 GitHub 账号
2. 自动创建并绑定 `SHORTURL_CACHE` KV namespace
3. 执行 `pnpm build` 构建 Web
4. 执行 `pnpm deploy` 部署 Worker
5. 安装每周 Turso 保活 Cron Trigger
6. 提示填写 `LIBSQL_URL`、`LIBSQL_AUTH_TOKEN`、可选的 `ADMIN_TOKEN`

部署时：

- `LIBSQL_URL`：填 Turso 的 `libsql://...` 地址
- `LIBSQL_AUTH_TOKEN`：填 `turso db tokens create capsulink` 输出的 token
- `ADMIN_TOKEN`：可选；填了以后进入后台需要 Token
- `PUBLIC_BASE_URL`：**留空**，应用会自动使用 Worker 的实际访问域名（`workers.dev` 或自定义域名）

部署完成后，如果数据库还没有迁移，首次进入后台会显示「初始化数据库」页面，点击按钮即可执行迁移。也可以在本地仓库执行：

```bash
cp apps/api/.dev.vars.example apps/api/.dev.vars
# 编辑 apps/api/.dev.vars，填入同一个 LIBSQL_URL / LIBSQL_AUTH_TOKEN

pnpm install
pnpm db:migrate
```

迁移会创建 `links`、`accesses` 和 `_migrations` 表。没有执行迁移时，后台会先显示初始化页面，不会直接进入链接管理。

> Cloudflare 的 Deploy 按钮对 monorepo 的支持有限。本项目已经提供根目录 `wrangler.jsonc`，并让根 `build` / `deploy` 脚本适配一键部署；如果按钮在你的账号下仍然因为 monorepo 构建失败，请使用下面的手动部署流程。

## 手动部署到 Cloudflare

如果不用一键部署，按下面的步骤操作。

### 1. 安装依赖

```bash
pnpm install
```

### 2. 创建 KV namespace

```bash
pnpm --filter @capsulink/api exec wrangler kv namespace create SHORTURL_CACHE
```

把输出的 id 写入根目录 `wrangler.jsonc` 中 `SHORTURL_CACHE` binding 的 `id`。

### 3. 配置 Turso

```bash
cp apps/api/.dev.vars.example apps/api/.dev.vars
```

编辑 `apps/api/.dev.vars`：

```env
LIBSQL_URL=libsql://your-database.turso.io
LIBSQL_AUTH_TOKEN=your-token
ADMIN_TOKEN=
PUBLIC_BASE_URL=
```

然后执行迁移：

```bash
pnpm db:migrate
```

### 4. 设置 Worker 密钥

```bash
pnpm --filter @capsulink/api exec wrangler secret put LIBSQL_URL --config ../../wrangler.jsonc
pnpm --filter @capsulink/api exec wrangler secret put LIBSQL_AUTH_TOKEN --config ../../wrangler.jsonc
pnpm --filter @capsulink/api exec wrangler secret put ADMIN_TOKEN --config ../../wrangler.jsonc
```

`ADMIN_TOKEN` 可以留空；如果不需要 Token 门禁，可以不设置。

### 5. 构建并部署

```bash
pnpm build
pnpm deploy
```

`pnpm build` 只构建 Web 静态资源；`pnpm deploy` 使用根目录 `wrangler.jsonc` 部署 Worker。

### 6. 自定义域名

- 直接把 Worker 绑定到自定义域名时，`PUBLIC_BASE_URL` 可以留空，短链会自动使用请求域名。
- 如果前端和 API 不在同一个 origin，或者你希望固定短链域名，设置 `PUBLIC_BASE_URL`。

## Turso 防归档（每周 Cron Trigger）

Turso 的免费数据库可能因长期不活跃被归档。项目内置了一个每周执行的 Cron Trigger：

```jsonc
{
  "triggers": {
    "crons": ["0 3 * * 1"],
  },
}
```

- 时间：每周一 03:00 UTC
- 执行内容：对 `app_meta` 表执行一次 `SELECT` 和一次 `INSERT ... ON CONFLICT DO UPDATE`
- 写入键：`last_keepalive_at`
- 不读取或修改用户链接、访问记录
- 未配置 `LIBSQL_URL` 时自动跳过
- 失败只写 Worker 日志，不影响正常请求

部署后可以用 `wrangler tail` 查看：

```text
Weekly Turso keepalive completed: 2026-12-01T03:00:00.000Z -> 2026-12-08T03:00:00.000Z
```

Cron Trigger 只在 Cloudflare 生产环境执行；`pnpm dev` 本地不会自动触发。Turso 的归档策略可能调整，以 Turso 官方文档为准。

## 首次访问与数据库迁移

`/api/config` 会返回：

- `databaseConfigured`：是否配置了远程 LibSQL / Turso
- `databaseMigrated`：`links`、`accesses`、`app_meta` 等迁移是否已经执行

如果数据库已配置但还没有迁移，首页不会直接进入管理后台，而是显示「初始化数据库」页面。点击「执行迁移」会调用：

```text
POST /api/admin/migrate
```

迁移接口只创建缺失的表，不会删除现有数据。设置 `ADMIN_TOKEN` 时，需要先登录再点击迁移。

如果不想使用界面，也可以运行：

```bash
pnpm db:migrate
```

### KV 绑定与降级

代码同时支持以下 KV binding 名称：

- `SHORTURL_CACHE`（根目录 `wrangler.jsonc` 默认）
- `CACHE`（`apps/api/wrangler.jsonc` 本地开发默认）

如果两个 binding 都不存在，Worker 会退化为进程内缓存和进程内限流，不会因为 `env.CACHE` 为 `undefined` 而崩溃。生产环境仍建议绑定 KV，以获得跨 isolate 的缓存和更准确的限流。

## 本地开发

```bash
pnpm install

cp apps/api/.dev.vars.example apps/api/.dev.vars
# 编辑 apps/api/.dev.vars：
#   LIBSQL_URL / LIBSQL_AUTH_TOKEN 填 Turso
#   PUBLIC_BASE_URL=http://localhost:5173
#   ADMIN_TOKEN 可选

pnpm db:migrate
pnpm dev
```

- Web: http://localhost:5173
- Worker: http://localhost:8787

`pnpm dev` 会先构建一次 Web，再并行启动 Vite 与 `wrangler dev`。Vite 把 `/api` 和 `/s/` 代理到 `127.0.0.1:8787`。

### 当前容器的 workerd 限制

本机容器中的 `workerd` 可能因为 Android 内核的 tcmalloc/地址空间限制无法启动。可以用不依赖 `workerd` 的 mock 模式做 UI 验证：

```bash
ADMIN_TOKEN=secret pnpm dev:mock
```

`dev:mock` 会启动：

- 内存版 API：`127.0.0.1:8787`
- Vite：`127.0.0.1:5173`

mock 数据不持久化，并会模拟 Cloudflare 的国家/地区/城市数据。它只用于开发验证，不是生产实现。

## 环境变量

| 变量                   | 必填 | 说明                                                   |
| ---------------------- | ---- | ------------------------------------------------------ |
| `LIBSQL_URL`           | 是   | 远程 LibSQL / Turso URL，例如 `libsql://xxx.turso.io`  |
| `LIBSQL_AUTH_TOKEN`    | 是   | 数据库 token                                           |
| `PUBLIC_BASE_URL`      | 否   | 短链使用的公开 origin；留空时使用 Worker 请求的 origin |
| `ADMIN_TOKEN`          | 否   | 设置后，首页、创建链接和管理接口都需要此 Token         |
| `MAX_URL_LENGTH`       | 否   | 默认 2048                                              |
| `DEFAULT_CODE_LENGTH`  | 否   | 默认 6                                                 |
| `RATE_LIMIT_ENABLED`   | 否   | 默认 `true`                                            |
| `RATE_LIMIT_WINDOW_MS` | 否   | 默认 60000                                             |
| `RATE_LIMIT_MAX`       | 否   | 默认 30 次/窗口                                        |
| `CORS_ORIGIN`          | 否   | 逗号分隔；默认使用 `PUBLIC_BASE_URL`                   |

Cloudflare KV binding：

```jsonc
{
  "kv_namespaces": [{ "binding": "SHORTURL_CACHE", "id": "<namespace-id>" }],
}
```

## 访问 Token

- 未设置 `ADMIN_TOKEN`：管理后台和创建接口开放，适合内网或反代认证后的部署。
- 设置 `ADMIN_TOKEN`：`/api/config` 返回 `authRequired: true`，首页显示 Token 登录页；创建链接、链接管理、删除、分析接口都需要 `Authorization: Bearer <token>`。
- Token 只保存在浏览器 `sessionStorage`，关闭标签页后需要重新输入。
- Token 比较使用 SHA-256 摘要的常量时间比较。
- 短链 `/s/:code` 始终公开，不受 Token 影响。

## 访问分析

`accesses` 表保存每次短链访问的匿名分析数据：

- 时间、短码、路径
- 国家 / 地区 / 城市 / 大洲 / 时区 / Cloudflare colo
- 经纬度、ASN / 组织
- 来源 URL / 来源 host
- 浏览器 / 版本、操作系统 / 版本、设备类型
- IP + UA 的 SHA-256 `visitor_hash`，不保存原始 IP

国家/地区优先读取 Cloudflare `request.cf`；国家缺失时回退 `CF-IPCountry`。本地 `dev:mock` 会模拟这些字段。已经写入数据库的旧记录如果 `country=null`，无法反推地理位置，仍会显示未知。

## API

| 方法     | 路径                     | 说明                               |
| -------- | ------------------------ | ---------------------------------- |
| `GET`    | `/api/config`            | 公开配置、链接限制、是否需要 Token |
| `GET`    | `/api/health`            | 数据库健康检查                     |
| `POST`   | `/api/links/url`         | 创建 URL 短链（可选鉴权）          |
| `GET`    | `/api/links/:code`       | 查询元数据（可选鉴权）             |
| `POST`   | `/api/admin/login`       | 验证访问 Token                     |
| `POST`   | `/api/admin/migrate`     | 创建缺失的数据库表                 |
| `GET`    | `/api/admin/links`       | 链接列表、搜索、分页               |
| `DELETE` | `/api/admin/links/:code` | 删除链接及其访问记录               |
| `GET`    | `/api/admin/analytics`   | 访问分析、分布、最近访问           |
| `GET`    | `/s/:code`               | 短链入口                           |
| `GET`    | `/s/:code/go`            | 中继页确认跳转                     |

创建 URL：

```bash
curl -X POST http://localhost:8787/api/links/url \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer your-admin-token' \
  -d '{
    "url": "https://example.com",
    "code": "hello1",
    "interstitial": false,
    "expiresAt": null
  }'
```

分析接口：

```bash
curl 'http://localhost:8787/api/admin/analytics?days=30&code=hello1' \
  -H 'Authorization: Bearer your-admin-token'
```

## 数据与缓存

`links` 表保存 URL 短链元数据：

```sql
CREATE TABLE links (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  target_url TEXT NOT NULL,
  title TEXT NOT NULL,
  interstitial INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  created_at TEXT NOT NULL,
  access_count INTEGER NOT NULL DEFAULT 0,
  last_accessed_at TEXT
);
```

`app_meta` 表保存初始化时间和每周保活时间，保活逻辑只读写 `last_keepalive_at`。

KV 缓存：

- `v1:link:<code>`：链接元数据，TTL 60 秒
- `v1:miss:<code>`：不存在标记，TTL 10 秒
- 创建成功后写入缓存；删除/过期时清理
- 访问计数和分析写入数据库，不经过 KV

限流使用 KV 计数器，按 IP + 时间窗口计数。它是轻量近似限流；需要严格限流时请配合 Cloudflare WAF / Rate Limiting 规则。

## 安全

- URL 只允许 `http/https`，拒绝带用户名/密码的 URL
- 不服务端抓取目标 URL
- 中继页只展示目标地址，用户确认后再跳转
- 访问 Token 使用常量时间摘要比较；Token 只存浏览器 `sessionStorage`
- 分析只保存 IP + UA 的 SHA-256 访客哈希，不保存原始 IP
- 公开部署建议叠加 Cloudflare Access 或反向代理认证

## 常用命令

```bash
pnpm dev                  # 构建 Web 后并行启动 Vite + wrangler dev
pnpm dev:mock             # 内存 API + Vite，仅 workerd 不可用时做 UI 验证
pnpm build                # 构建 Web（Cloudflare 一键部署的 build 命令）
pnpm build:all            # 构建 Web + wrangler deploy --dry-run
pnpm deploy               # 使用根目录 wrangler.jsonc 部署 Worker
pnpm test                 # Worker 集成测试 + 前端纯函数测试
pnpm check                # Oxfmt + Oxlint
pnpm check:full           # check + 本机 plain-ptrs tsrs
pnpm typecheck            # shared + api + web
pnpm db:migrate           # 对远程 LibSQL 执行迁移
pnpm cleanup              # 删除过期链接及其访问记录
```

## 目录

```text
apps/web                 Vue 3.6 Vapor 前端
apps/web/src/assets      HarmonyOS 图标字体（MIT）、世界地图（CC-BY-4.0）
apps/api                 Cloudflare Worker + Hono
apps/api/migrations      LibSQL 迁移
apps/api/test            Hono app.request 集成测试
packages/shared          zod schema、链接/分析类型、中英文字典
wrangler.jsonc           一键部署 / 手动部署使用的根 Worker 配置
```

## 图标、字体与地图

- 字体：`HarmonyOS Sans SC`
- 图标：`IKKI2000/harmonyos-icons`，MIT，已 vendored 到 `apps/web/src/assets/harmonyos`
- 地图：`@svg-maps/world` 2.0.0，CC-BY-4.0，路径已本地化并四舍五入到 1 位小数；见 `apps/web/src/assets/world.NOTICE`
