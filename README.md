# CapsuLink

CapsuLink 是一个 TypeScript 全栈项目脚手架，用来验证一套非常前沿的工具链组合：

- 前端：Vue `3.6.0-rc.18` + Vapor Mode + Vue Router 5 + Reka UI Vapor + Tailwind CSS 4
- 后端：Hono 4 + `@hono/node-server` + zod 4
- 数据库：LibSQL（`@libsql/client` 0.18）
- 工具链：Vite+ `1.9.0`（Vite 8.4、Rolldown、Vitest 5、Oxlint、Oxfmt、tsrs 7.1）
- 类型检查：TypeScript `7.1.0-beta` + `@vue/content-mapper` alpha；本机可选 plain-ptrs tsrs

当前版本只包含可运行骨架：健康检查、数据库迁移、Vapor 首页、Reka UI Tooltip、响应式布局。业务模块（链接收藏等）留待后续迭代。

## 快速开始

```bash
pnpm install
pnpm db:migrate
pnpm dev
```

- Web: http://localhost:5173
- API: http://localhost:3001/api/health

`pnpm dev` 会并行启动 `apps/web` 的 Vite 开发服务器和 `apps/api` 的 `vpx --watch` 进程。Vite 会把 `/api` 代理到 `127.0.0.1:3001`。

## 常用命令

```bash
pnpm dev                  # 并行启动前后端
pnpm build                # 构建 web 与 api
pnpm test                 # 运行所有 workspace 测试
pnpm check                # Oxfmt + Oxlint
pnpm check:full           # Oxfmt + Oxlint + 本机 plain-ptrs tsrs 类型检查
pnpm typecheck            # TypeScript 7.1 + Vue content mapper
pnpm typecheck:tsrs       # 使用 node_modules 中的 tsrs（CI 使用）
pnpm typecheck:tsrs:local # 使用 ~/.local/bin/tsrs（本机 plain-ptrs 编译版）
pnpm tsrs:build           # 编译 plain-ptrs tsrs 到 ~/.local/bin
pnpm db:migrate           # 执行 LibSQL 迁移
```

> `pnpm tsrs:build` 会安装 Rust 工具链、克隆 `oxc-project/tsrs` 并编译，耗时较长；只在需要本机 tsrs 时执行。

## 目录

```
apps/web                 Vue 3.6 RC + Vapor 前端
apps/api                 Hono + LibSQL 后端
packages/shared          zod schema 与共享类型
apps/api/migrations      SQL 迁移
data/                    本地 LibSQL 文件（gitignore）
```

## 数据库

默认使用本地文件：

```env
LIBSQL_URL=file:./data/capsulink.db
```

也支持远程 Turso 与嵌入式副本：

```env
LIBSQL_URL=libsql://your-db.turso.io
LIBSQL_AUTH_TOKEN=...
```

```env
LIBSQL_URL=file:./data/replica.db
LIBSQL_SYNC_URL=libsql://your-db.turso.io
LIBSQL_AUTH_TOKEN=...
```

## 类型检查说明

当前 Vue 生态的两个现实限制：

1. `vue-tsc@3.3.14` 不支持 TypeScript 7，因此本项目改用 TypeScript 7.1 的 content mapper：`@vue/content-mapper@4.0.0-alpha.0`。
2. Vite+ 的 `vp check` 使用 tsrs，但 tsrs 的固定 32 GiB 地址空间映射在当前 Android 内核容器中无法启动。因此：
   - `vp check` 的 `typeAware` / `typeCheck` 默认关闭，只做 Oxfmt + Oxlint；
   - 本机类型检查使用 `tsc --runExternalCode`；
   - CI 在标准 Linux x86_64 上使用 Vite+ 内置 tsrs 做类型感知 lint；
   - 本机已编译 plain-ptrs tsrs 并验证通过，使用 `pnpm typecheck:tsrs:local` 或 `pnpm check:full`。

## Vapor 说明

Vue `3.6.0-rc.18` 的 `vue` 包主入口仍然只导出 VDOM API，Vapor API 位于 `@vue/runtime-vapor` 和 `vue.runtime-with-vapor` 浏览器构建中。本项目在 `apps/web/vite.config.ts` 中把 `vue` 精确 alias 到 `vue/dist/vue.runtime-with-vapor.esm-browser.js`，并用 `apps/web/src/types/vue-vapor.d.ts` 提供类型合并。

Vue Router 5 的 Vapor 入口（`vue-router/experimental/vapor`）仍会引入部分 VDOM 组件，因此当前构建不是严格意义上的“零 VDOM 字节”。这是 rc 阶段的限制，待 Vue Router 提供纯 Vapor core 后可进一步优化。

## Docker

```bash
docker build -t capsulink .
docker run --rm -p 3001:3001 -v "$PWD/data:/app/data" capsulink
```

生产镜像由 Hono 托管 `apps/web/dist` 静态文件，API 在 `/api`。

## 安全

- 所有 SQL 使用参数化查询。
- 环境变量通过 zod 校验。
- CORS 白名单由 `CORS_ORIGIN` 控制。
- Hono `secureHeaders`、`bodyLimit`、统一错误处理。
- 不把 `.env`、`data/`、`node_modules` 提交到仓库。

## 已知限制

- Vue 3.6 仍是 RC，Vapor 与 content mapper 都是实验性接口。
- Reka UI `reka-ui/vapor` 仍是实验性入口。
- 本机 tsrs 需要 plain-ptrs 编译版；`node_modules` 中的 tsrs 是 compressed-ptrs 版本，在当前 Android 内核上会崩溃。
- `vp check` 的完整类型检查需要在标准 Linux x86_64（CI）上运行。
