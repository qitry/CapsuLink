# CapsuLink 项目上下文

## 定位

CapsuLink 是一个运行在 Cloudflare Workers 上的短链接应用。动作/按钮统一叫 **CapsuShare**，生成的分享入口叫 **CapsuShare link**。只支持 URL，不提供文件上传/文件分享功能。

可选 `ADMIN_TOKEN` 访问 Token：设置后首页、创建接口和管理接口都需要先验证 Token；未设置时后台开放。创建接口按 IP 限流，公开部署仍建议放在 Cloudflare Access 或反向代理认证之后。

## 架构

```text
Cloudflare Worker
├── Hono（Web 标准路由）
├── @libsql/client/web → 远程 LibSQL / Turso
├── KV binding SHORTURL_CACHE / CACHE → 链接元数据缓存
├── accesses 表       → 访问分析
└── Workers Assets    → apps/web/dist

Vue 3.6 Vapor 前端
├── 黑白灰、小圆角
├── HarmonyOS Sans SC
├── 鸿蒙图标字体
├── SVG 世界地图
├── 链接管理 / 访问分析后台
└── 中 / 英双语
```

本地：

```text
浏览器 → Vite 5173 → /api、/s/ 代理 → Worker 8787
```

生产不再需要 Node 运行时、Docker 或本地磁盘数据库。

## 版本基线

| 组件                      | 版本                      |
| ------------------------- | ------------------------- |
| Node.js                   | 24.22.2                   |
| pnpm                      | 12.26.0                   |
| Vite+                     | 1.9.0                     |
| Vite / Rolldown           | 8.4.0 / 1.3.4             |
| Vitest                    | 5.1.2                     |
| Oxlint / Oxfmt            | 1.96.0 / 0.81.0           |
| tsrs                      | 7.1.0-beta.tsrs7          |
| Vue                       | 3.6.0-rc.18               |
| Vue Router                | 5.6.1                     |
| Reka UI                   | 2.12.0（`reka-ui/vapor`） |
| Tailwind CSS              | 4.3.5                     |
| Hono                      | 4.13.23                   |
| @libsql/client            | 0.18.0                    |
| wrangler                  | 4.171.0                   |
| @cloudflare/workers-types | 5.20261203.1              |
| zod                       | 4.6.7                     |
| TypeScript                | 7.1.0-beta                |
| @vue/content-mapper       | 4.0.0-alpha.0             |

所有 Vue 包通过 `pnpm-workspace.yaml` 的 `overrides` 固定到 `3.6.0-rc.18`。

## 目录

```text
apps/web                    Vue 3.6 RC + Vapor + Vue Router 5 + Reka UI Vapor + Tailwind 4
apps/web/src/assets/harmonyos  HarmonyOS 图标字体（MIT，vendored）
apps/web/src/assets/world.json 世界地图路径（CC-BY-4.0，已四舍五入）
apps/api                    Cloudflare Worker + Hono
apps/api/migrations         LibSQL 迁移
apps/api/src/db/migrations.ts Worker 内置迁移 SQL（与 migrations 文件同步）
apps/api/test               Hono app.request 集成测试
apps/api/scripts            迁移、清理、本地 mock API
apps/api/src/services/keepalive.ts 每周 Turso 读写保活
packages/shared             zod schema、链接/分析类型、中英文字典
wrangler.jsonc              一键部署 / 手动部署使用的根 Worker 配置
```

## 命令

```bash
pnpm dev                  # 构建 Web 后并行启动 Vite 5173 + wrangler dev 8787
pnpm dev:web              # 只启动 Vite
pnpm dev:api              # 只启动 wrangler dev
pnpm dev:mock             # 内存 API + Vite，仅 workerd 不可用时做 UI 验证
pnpm build                # 构建 Web（Cloudflare Deploy 按钮的 build 命令）
pnpm build:all            # 构建 Web + wrangler deploy --dry-run
pnpm deploy               # 使用根目录 wrangler.jsonc 部署 Worker
pnpm test                 # Worker 集成测试 + 前端纯函数测试
pnpm check                # vp check（Oxfmt + Oxlint，typeCheck 关闭）
pnpm check:full           # vp check + 本机 plain-ptrs tsrs
pnpm typecheck            # shared + api + web
pnpm db:migrate           # 对远程 LibSQL 执行迁移
pnpm cleanup              # 删除过期链接及其访问记录
pnpm deploy               # 构建 Web 并部署 Worker
```

## 功能与路由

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

短链统一使用 `/s/:code`，不使用根路径 `/:code`，避免与 SPA 路由和静态资源冲突。

Vite 代理必须写成 `'^/s/'`，不能写 `'/s'`，否则 `/src/*` 也会被代理到 Worker，导致开发页面空白。

## 环境变量

- `LIBSQL_URL`、`LIBSQL_AUTH_TOKEN`：远程数据库，必填；不支持 `file:` 本地库回退。
- `PUBLIC_BASE_URL`：生成短链的公开 origin；留空时使用 Worker 请求 origin，适配一键部署和自定义域名。
- `ADMIN_TOKEN`：可选访问 Token；设置后首页、创建接口和管理接口都需要 `Authorization: Bearer <token>`。
- `MAX_URL_LENGTH`、`DEFAULT_CODE_LENGTH`。
- `RATE_LIMIT_ENABLED`、`RATE_LIMIT_WINDOW_MS`、`RATE_LIMIT_MAX`。
- `CORS_ORIGIN`：逗号分隔，默认 `PUBLIC_BASE_URL`。

本地复制 `apps/api/.dev.vars.example` 为 `apps/api/.dev.vars`。生产使用 `wrangler secret put` 或 `wrangler.jsonc` 的 `vars`。

## 数据与缓存

- `links` 表保存 URL 短链元数据；没有 `files` 表，没有文件字段。
- `accesses` 表保存每次访问：`link_id`、`code`、`accessed_at`、`path`、国家/地区/城市/大洲/时区/边缘节点、经纬度、ASN/组织、来源 URL/来源 host、浏览器/版本、系统/版本、设备类型、UA、`visitor_hash`。
- `visitor_hash` 是 IP + UA 的 SHA-256；不保存原始 IP。
- 访问记录优先读取 Cloudflare `request.cf` 的国家/地区/城市；国家缺失时回退 `CF-IPCountry`。`dev:mock` 会模拟这些字段。
- `links.code` 大小写敏感唯一；`expires_at` 为 UTC ISO 字符串，`NULL` 表示永不过期。
- `interstitial` 默认 `0`（关闭），创建时显式传 `true` 才开启中继页。
- 过期访问惰性返回 `410`；`pnpm cleanup` 删除过期链接及其 `accesses` 记录。
- 迁移 runner 使用 `transaction.executeMultiple(sql)` 执行多语句 SQL 文件；不要改回 `execute(sql)`，否则只会执行第一条语句。
- Worker 内置迁移在 `src/db/migrations.ts`，与 `migrations/*.sql` 保持同步；`test/migrations.test.ts` 会校验。
- `/api/config` 返回 `databaseMigrated`；未迁移时首页显示「初始化数据库」按钮，调用 `POST /api/admin/migrate`。
- KV 缓存：`v1:link:<code>` TTL 60 秒，`v1:miss:<code>` TTL 10 秒；创建成功后写缓存，删除/过期时清理。
- KV binding 支持 `SHORTURL_CACHE`（根配置默认）和 `CACHE`（本地 API 配置默认）；都缺失时退化为进程内缓存和进程内限流，不能直接访问 `env.CACHE`。
- 访问计数和分析记录通过 `ctx.waitUntil` 异步写数据库，不经过 KV；分析失败不能影响短链跳转。
- 限流使用 KV 计数器（IP + 时间窗口），是轻量近似限流；严格限流配合 Cloudflare WAF。

## Turso 保活

- 根 `wrangler.jsonc` 与 `apps/api/wrangler.jsonc` 都配置 `triggers.crons = ["0 3 * * 1"]`，每周一 03:00 UTC 执行。
- Worker 的 `scheduled` 入口调用 `runKeepAlive(db)`，对 `app_meta` 执行一次 `SELECT` 和一次 `INSERT ... ON CONFLICT DO UPDATE`，写入 `last_keepalive_at`。
- 不读写用户链接和访问记录；未配置 `LIBSQL_URL` 时跳过；失败只记录 Worker 日志。
- 测试：`apps/api/test/keepalive.test.ts`。
- Cron Trigger 只在生产环境执行；本地 `wrangler dev` 不会自动触发。

## Worker 约束

- Worker 代码必须使用 `@libsql/client/web`，不能使用 Node 版 `@libsql/client`。
- 不要在 Worker 代码中引入 `node:crypto`、`node:fs`、`node:path` 等 Node 内置模块。
- 使用 `crypto.randomUUID()`、`crypto.getRandomValues()`。
- `wrangler.jsonc` 的 `assets.run_worker_first` 使用 `["/api/*", "/s/*"]`，静态资源由 Assets 直接服务；`not_found_handling` 为 `single-page-application`。
- `apps/api/src/index.ts` 仍保留 `env.ASSETS` 回退逻辑，便于本地或配置变更时兜底。
- `secureHeaders` 全局关闭 `xFrameOptions`、`crossOriginResourcePolicy`、`crossOriginOpenerPolicy`；页面通过 `pageHeaders` 自行设置 `X-Frame-Options: SAMEORIGIN`。
- `@libsql/client/web` 在 Node 测试/脚本中也可用；测试使用 Node 版 `@libsql/client` 内存库。

## 访问 Token 与后台

- `ADMIN_TOKEN` 未设置时后台开放；设置后 `/api/config` 返回 `authRequired: true`。
- `requireAdmin` 同时接受 `Authorization: Bearer <token>` 与 `X-Admin-Token`；Token 用 SHA-256 摘要常量时间比较。
- Token 只存浏览器 `sessionStorage`，关闭标签页后需重新输入；退出会清空。
- `POST /api/links/url` 与全部 `/api/admin/*` 都经过鉴权；`/s/:code` 始终公开。
- 后台包含：新建/搜索/分页/复制/打开/删除链接；访问总量、独立访客、今日访问、最近访问；世界地图、国家/地区、地区、城市、来源、浏览器、系统、设备、链接、24 小时、每日趋势、访问明细。
- 删除链接时先删 `accesses` 再删 `links`，并清理 KV。

## 安全决策

- URL 只允许 `http/https`，拒绝带用户名/密码的 URL；不服务端抓取目标 URL。
- 分析数据只保存匿名访客哈希，不保存原始 IP；管理接口需要 Token 时不得暴露给未授权访问。
- 中继页只展示目标地址，用户确认后再跳转。
- 页面 CSP：`default-src 'none'`、`style-src 'unsafe-inline'`、`img-src 'self' data:`、`base-uri 'none'`、`form-action 'self'`。
- 公开部署建议加 Cloudflare Access / 反向代理认证。

## 前端约定

- 产品名：`CapsuLink`
- 动作/按钮：`CapsuShare`
- 生成物：`CapsuShare link`
- 组件名：`CapsuShareButton.vue`
- 事件名：`capsushare:create`
- 文案统一在 `packages/shared/src/i18n.ts`，不要散落硬编码；前端通过 `useI18n()` 读取，服务端页面通过 `translate()` 渲染。
- 主按钮：`CapsuShare`
- 提交中：`CapsuSharing...`
- 按钮下方：`创建短链并分享`
- hover：`Create a short link for any URL`（原生 `title`）
- 空状态：`粘贴链接，点击 CapsuShare 生成你的分享入口。`
- 成功：`CapsuShare 已创建，链接已复制`
- 失败：`CapsuShare 创建失败，请重试`
- 中英切换按钮显示目标语言：中文界面显示 `EN`，英文界面显示 `中文`。
- 语言存 `localStorage`，同时写 `capsulink_locale` cookie，让服务端短链页面跟随选择。
- 过期时间使用自定义下拉选择器（按钮 + `role="listbox"`），默认 `永不过期`；不要用 6 个平铺按钮。
- 转跳中继页默认关闭；开关使用 Reka UI vapor `SwitchRoot` / `SwitchThumb`。
- 结果区域只保留短链、复制、打开；过期时间用一行普通文字显示，不要 tag。
- 新建链接表单放在弹窗中，由「新建链接」按钮打开；不要默认常驻页面，也不要给表单再套一层卡片。弹窗本身是对话框，关闭后回到链接管理页面。
- 登录页不要套卡片；输入 Token 后进入链接管理后台。
- 后台使用 `AdminDashboard`、`LinkTable`、`AnalyticsPanel`、`WorldMap`、`BarList`、`VisitsTable`、`DropdownSelect`。
- 未迁移时使用 `MigrationView`，按钮调用迁移接口，成功后 `init(true)` 刷新配置。
- 访问分析包含地图、国家/地区、地区、城市、来源、浏览器、系统、设备、链接、24 小时、每日趋势和访问明细；不要只做一两个统计数字。
- 不显示技术栈 tag、功能 tag、营销长文案、页脚宣传语。
- 所有组件使用 `<script setup vapor lang="ts">`。

## Vapor / tsrs 约束

- Vue 3.6 RC 的 `vue` 主入口不导出 Vapor API；`vite.config.ts` 将 `vue` alias 到 `vue/dist/vue.runtime-with-vapor.esm-browser.js`，并用 `apps/web/src/types/vue-vapor.d.ts` 做类型合并。
- 不要把 `vue` 指向 `@vue/runtime-vapor`：它不重新导出 `ref`、`computed`、`h`、`defineComponent`，Vue Router 主包会解析失败。
- Vue Router 5 的 Vapor 入口仍引入部分 VDOM 组件，当前构建不是严格零 VDOM 字节。
- 当前 Android 内核下 tsrs compressed-ptrs 会因固定 32 GiB 地址范围 abort；根 `vite.config.ts` 的 `lint.options.typeAware` / `typeCheck` 必须保持 `false`。
- 本机类型检查使用 `tsc --runExternalCode` 或 `~/.local/bin/tsrs`；`node_modules/.bin/tsrs` 是 compressed-ptrs 版本，本机不可用。
- CI 在 ubuntu-latest x86_64 上使用 Vite+ 内置 tsrs，可运行 `vp lint --type-aware`。

## 设计与视觉

- 黑白灰：`#0a0a0a` 主色、`#ffffff` 背景、`#fafafa` 次级背景、`#e5e5e5` 边框、`#737373` 次要文字。
- 小圆角：按钮 6px、输入框/卡片 8px、弹层 8px；不要胶囊、不要彩色渐变。
- 字体：`"HarmonyOS Sans SC", system-ui, sans-serif`。
- 图标：`IKKI2000/harmonyos-icons`（MIT），vendored 在 `apps/web/src/assets/harmonyos`；只使用少量图标。
- 地图：`@svg-maps/world` 2.0.0（CC-BY-4.0），vendored 为 `apps/web/src/assets/world.json`；保留 `world.NOTICE` 归属说明。
- Tailwind 4 默认颜色使用 `oklch()`，Obscura 不支持；`apps/web/src/style.css` 的 `@theme` 已用十六进制覆盖 `neutral-*` 和 `white`，不要删除。
- 移动端 390px、桌面 1440px 均不得横向溢出。
- 表单控件给显式高度/宽度；Obscura 对 `<button>` padding、`<select>` 宽度支持不完整。
- 所有按钮文字加 `whitespace-nowrap`，避免 Obscura 把按钮文字挤成多行。
- 弹窗面板、表单和栅格子项必须加 `min-w-0` / `max-w-full`，否则 flex/grid 的 min-content 会把弹窗撑出横向溢出；输入框和自定义下拉也要加。
- 自定义下拉选择器避免原生 `<select>` 在 Obscura 中把中文 option 渲染成方框；按钮和选项都要 `whitespace-nowrap`。

## 验证

```bash
pnpm check:full
pnpm typecheck
pnpm test
pnpm build:all
```

- `pnpm test`：API 10 个测试文件、48 个用例，Web 1 个测试文件、3 个用例；API 使用内存 LibSQL + Hono `app.request` 覆盖创建、重复短码、URL 校验、中继页、直接跳转、404/410、KV 缓存、miss 缓存、配置、工具函数、Token 鉴权、链接列表/删除、访问记录、分析聚合、UA 解析。
- `pnpm build`：只构建 Web，供 Cloudflare Deploy 按钮使用；`pnpm build:all` 构建 Web 并执行 `wrangler deploy --dry-run --outdir dist`。
- 当前容器 `wrangler dev` / workerd 可能因 tcmalloc 地址空间限制崩溃；不要反复重试。用 `app.request` 测试与 `wrangler deploy --dry-run` 作为替代证据。
- 需要本地 UI 验证且 workerd 不可用时，运行 `ADMIN_TOKEN=secret pnpm dev:mock` 启动内存 API（端口 8787）+ Vite（5173）；mock 数据不持久化，并会模拟 Cloudflare 地理位置。该 mock 仅用于开发验证，不是生产实现。

视觉验证：

```bash
VERIFY_URL=http://127.0.0.1:5173/ VERIFY_MOUNT='#app' VERIFY_FULL=1 \
  node ~/.config/opencode/scripts/verify-ui.mjs
```

必须确认：无 console error、`overflowX = 0`、中文不是方框、Token 登录可用、「新建链接」弹窗可用且创建后自动关闭、链接列表可创建/删除、地图/地区/来源/浏览器/系统/设备/访问明细有数据、成功 toast 文案正确、移动端无溢出。

## 交付

- GitHub Actions：`.github/workflows/ci.yml`，使用 `voidzero-dev/setup-vp@v1.22.0`，执行 install、check、typecheck、test、`pnpm build:all`。
- 一键部署：根目录 `wrangler.jsonc`、根 `build` / `deploy` 脚本和 `.dev.vars.example` 供 Cloudflare Deploy 按钮读取；Turso 免费数据库步骤写在 README。
- 根 KV binding 使用 `SHORTURL_CACHE`；代码同时兼容 `CACHE`，缺失时降级，避免 `env.CACHE.get` 运行时崩溃。
- 不再提供 Dockerfile；Cloudflare Workers 直接部署。
- Git 提交信息使用单行 Apache 规范。
