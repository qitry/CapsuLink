# CapsuLink 项目上下文

## 定位

CapsuLink 是一个 TypeScript 全栈脚手架，用来验证 Vue 3.6 Vapor、Vite+、Oxc、tsrs、LibSQL 与 Hono 的组合。首版只包含可运行骨架，不实现链接收藏业务 CRUD。

## 版本基线

| 组件                | 版本                      |
| ------------------- | ------------------------- |
| Node.js             | 24.22.2                   |
| pnpm                | 12.26.0                   |
| Vite+               | 1.9.0                     |
| Vite / Rolldown     | 8.4.0 / 1.3.4             |
| Vitest              | 5.1.2                     |
| Oxlint / Oxfmt      | 1.96.0 / 0.81.0           |
| tsrs                | 7.1.0-beta.tsrs7          |
| Vue                 | 3.6.0-rc.18               |
| Vue Router          | 5.6.1                     |
| Reka UI             | 2.12.0（`reka-ui/vapor`） |
| Tailwind CSS        | 4.3.5                     |
| Hono                | 4.13.23                   |
| @hono/node-server   | 2.1.11                    |
| @libsql/client      | 0.18.0                    |
| zod                 | 4.6.7                     |
| TypeScript          | 7.1.0-beta                |
| @vue/content-mapper | 4.0.0-alpha.0             |

所有 Vue 包通过 `pnpm-workspace.yaml` 的 `overrides` 固定到 `3.6.0-rc.18`，避免 content mapper 或 Reka UI 拉入 3.5.x。

## 目录

```
apps/web                 Vue 3.6 RC + Vapor + Vue Router 5 + Reka UI Vapor + Tailwind 4
apps/api                 Hono + @libsql/client + zod
packages/shared          zod schema 与共享类型
apps/api/migrations      LibSQL SQL 迁移
data/                    本地 LibSQL 文件（gitignore）
```

## 命令

```bash
pnpm dev                  # vp run -r --parallel dev
pnpm build                # vp run -r build
pnpm test                 # vp run -r test
pnpm check                # vp check（Oxfmt + Oxlint，typeCheck 关闭）
pnpm check:full           # vp check + 本机 plain-ptrs tsrs 类型检查
pnpm typecheck            # tsc 7.1 + content mapper
pnpm typecheck:tsrs       # node_modules 中的 tsrs（CI）
pnpm typecheck:tsrs:local # ~/.local/bin/tsrs（本机 plain-ptrs）
pnpm db:migrate           # 执行迁移
```

## 关键决策与限制

### 1. tsrs 与 Android 内核

当前容器运行在 Android 13 内核（aarch64）。tsrs 7.1 的 compressed-ptrs 构建需要固定映射 32 GiB 地址范围，会直接 abort：

```
tsrs: the arena address range at 0x400100000000 is taken ...
```

因此：

- 根 `vite.config.ts` 的 `lint.options.typeAware` 与 `typeCheck` 必须保持 `false`，否则本机 `vp check` 会调用 tsrs-lint 并崩溃。
- 本机类型检查使用 `tsc --runExternalCode`（TypeScript 7.1 beta）。
- 本机 plain-ptrs tsrs 已从 `~/.local/src/tsrs` 编译并安装到 `~/.local/bin/tsrs`（29 MB），`pnpm typecheck:tsrs:local` 已验证 shared、api、web（content mapper）全部通过。
- 编译命令已封装为 `pnpm tsrs:build`（`scripts/build-tsrs-plain.sh`）：
  ```bash
  source "$HOME/.cargo/env"
  cd ~/.local/src/tsrs
  CARGO_BUILD_JOBS=1 CARGO_PROFILE_CI_CODEGEN_UNITS=4 \
    cargo build --profile ci -p tsrs_cli -p tsrs_lint --features tsrs_core/plain-ptrs
  install -m 755 target/ci/tsrs target/ci/tsrs-lint ~/.local/bin/
  ```
- CI 在 ubuntu-latest x86_64 上使用 Vite+ 内置 tsrs，可正常跑 `vp lint --type-aware` 与 `tsrs --noEmit`。
- 不要把 `node_modules/.bin/tsrs` 当作本机可用的 tsrs；它是 compressed-ptrs 版本。

### 2. Vue 3.6 RC 的 Vapor 入口

`vue@3.6.0-rc.18` 的 npm 包主入口只导出 VDOM API，`createVaporApp` 位于 `@vue/runtime-vapor` 和 `vue/dist/vue.runtime-with-vapor.esm-browser.js`。项目采用：

- Vite alias：`/^vue$/` -> `apps/web/node_modules/vue/dist/vue.runtime-with-vapor.esm-browser.js`
- 类型 shim：`apps/web/src/types/vue-vapor.d.ts` 合并 `@vue/runtime-dom`、`@vue/runtime-vapor`、`@vue/reactivity`
- `tsconfig.json` 的 `paths.vue` 指向该 shim

不要直接把 `vue` 指向 `@vue/runtime-vapor`：它不重新导出 `ref`、`computed`、`h`、`defineComponent`，Vue Router 主包会解析失败。

Vue Router 5 的 `vue-router/experimental/vapor` 仍引入 VDOM 组件，所以当前构建包含 VDOM runtime。待上游提供纯 Vapor core 后再优化。

### 3. Vapor 编码约束

- 所有组件使用 `<script setup vapor lang="ts">`。
- 不使用 Options API、`getCurrentInstance()`、`app.config.globalProperties`、`v-memo`、`@vue:xxx` 元素生命周期。
- 事件默认直接绑定；需要委托时使用 `.delegate`。
- 不使用 `<Suspense>`。
- 路由组件必须是 Vapor 组件；`RouterView` 的 slot 使用 `<component :is="Component" />`。
- Reka UI 使用 `reka-ui/vapor`，不要从 `reka-ui` 主入口导入；`asChild` 在 Vapor 下有属性覆盖差异，表单控件需要显式宽度。

### 4. 类型检查

- 前端：`tsc --runExternalCode --noEmit -p apps/web/tsconfig.json`，content mapper 配置在 `tsconfig.json` 的顶层 `contentMappers`。
- 后端/共享：`tsc --noEmit -p ...`。
- CI 额外跑 `vp lint --type-aware` 和 `tsrs --noEmit`。
- 如果 content mapper alpha 出现 Vapor 类型解析问题，回退路径是 `vue-tsc@3.3.14` + `@typescript/typescript6@6.0.2`（需要改 tsconfig，移除 contentMappers）。

### 5. LibSQL

- 默认 `LIBSQL_URL=file:./data/capsulink.db`。
- `createDb()` 会在打开本地文件前创建父目录。
- 迁移 runner 使用 `_migrations` 表记录已执行文件，事务执行 SQL。
- 支持远程 Turso 与嵌入式副本（`LIBSQL_SYNC_URL` + `LIBSQL_AUTH_TOKEN`）。
- 生产 Docker 使用 `LIBSQL_URL=file:/app/data/capsulink.db`，挂载 `/app/data`。

### 6. 安全约定

- SQL 必须参数化。
- 请求体默认限制 1 MiB。
- CORS 只允许 `CORS_ORIGIN` 中的源。
- 错误响应不泄露堆栈。
- 不提交 `.env`、`data/`、`node_modules`。
- 如果后续加入用户输入 URL，必须限制协议为 `http/https` 并做长度校验。

### 7. 设计与 UI

- Shadcn Like：中性色、低饱和度、细边框、圆角 12–24px、轻阴影。
- 字体：`"HarmonyOS Sans SC", system-ui, sans-serif`。
- 图标：内联 SVG，不使用依赖 VDOM 的图标组件库。
- 亮/暗色通过 `.dark` class 切换（Tailwind 4 `@custom-variant`）。
- 移动端 390px、桌面 1440px 均不得横向溢出。
- Obscura 会把 Tailwind `rounded-full` 的 `2147483647px` 渲染为 `0`，按钮使用 `rounded-[999px]` 以保证截图与真实浏览器一致；不要改回 `rounded-full`。

## 验证流程

```bash
pnpm check
pnpm typecheck
pnpm test
pnpm build
```

运行时：

```bash
pnpm dev
curl http://127.0.0.1:3001/api/health
```

视觉验证使用 Obscura（本机 aarch64）：

```bash
VERIFY_URL=http://127.0.0.1:5173/ VERIFY_MOUNT='#app' VERIFY_FULL=1 \
  node ~/.config/opencode/scripts/verify-ui.mjs
```

必须确认：无 console error、`overflowX = 0`、中文不是方框、Reka UI Tooltip 能挂载。

## 交付

- GitHub Actions：`.github/workflows/ci.yml`，使用 `voidzero-dev/setup-vp@v1.22.0`。
- Docker：多阶段构建，Vite+ 1.9.0 构建阶段 + `node:24-slim` 运行阶段，Hono 托管静态文件。
- Git 提交信息使用单行 Apache 规范，例如 `feat: 初始化 CapsuLink 全栈脚手架`。
