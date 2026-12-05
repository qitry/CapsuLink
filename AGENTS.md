# CapsuLink 项目上下文

## 定位

CapsuLink 是一个自托管的短链接与文件分享应用。动作/按钮统一叫 **CapsuShare**，生成的分享入口叫 **CapsuShare link**。支持 URL、图片、视频、音频、HTML 与任意文件。

首版没有登录系统，创建接口按 IP 限流；公开部署建议放在反向代理认证之后。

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
| file-type           | 22.3.0                    |
| mime-types          | 3.0.2                     |
| TypeScript          | 7.1.0-beta                |
| @vue/content-mapper | 4.0.0-alpha.0             |

所有 Vue 包通过 `pnpm-workspace.yaml` 的 `overrides` 固定到 `3.6.0-rc.18`。

## 目录

```
apps/web                 Vue 3.6 RC + Vapor + Vue Router 5 + Reka UI Vapor + Tailwind 4
apps/api                 Hono + @libsql/client + zod
apps/api/migrations      SQL 迁移
packages/shared          zod schema、链接类型、错误类型
data/                    本地 LibSQL、uploads、tmp（gitignore）
```

## 命令

```bash
pnpm dev                  # vp run -r --parallel dev
pnpm build                # vp run -r build
pnpm test                 # API 集成测试 + 前端纯函数测试
pnpm check                # vp check（Oxfmt + Oxlint，typeCheck 关闭）
pnpm check:full           # vp check + 本机 plain-ptrs tsrs 类型检查
pnpm typecheck            # tsc 7.1 + content mapper
pnpm typecheck:tsrs       # node_modules 中的 tsrs（CI）
pnpm typecheck:tsrs:local # ~/.local/bin/tsrs（本机 plain-ptrs）
pnpm db:migrate           # 执行迁移
pnpm cleanup              # 清理过期链接、孤儿文件、旧临时文件
pnpm tsrs:build           # 重新编译 plain-ptrs tsrs
```

## 功能与路由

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

短链统一使用 `/s/:code`，不使用根路径 `/:code`，避免与 SPA 路由和静态资源冲突。

Vite 代理必须写成 `'^/s/'`，不能写 `'/s'`，否则 `/src/*` 也会被代理到 API，导致开发页面空白。

## 数据与文件

- LibSQL 保存 `links` 与 `files` 元数据。
- 文件本体保存在 `DATA_DIR/uploads/<sha256 前两位>/<sha256>`，按 SHA-256 去重。
- `files.sha256` 与 `storage_key` 唯一；`links.code` 大小写敏感唯一。
- `links.expires_at` 为 UTC ISO 字符串，`NULL` 表示永不过期。
- 过期访问惰性返回 `410`；`pnpm cleanup` 删除过期链接和无引用文件。
- 上传流式写入 `DATA_DIR/tmp`，同时计算哈希与字节数；超过 `MAX_UPLOAD_BYTES` 立即中止并清理。
- `file-type` 魔数检测 + `mime-types` 扩展名兜底；HTML/SVG 有特殊安全处理。
- 迁移 runner 使用 `transaction.executeMultiple(sql)` 执行多语句 SQL 文件；不要改回 `execute(sql)`，否则只会执行第一条语句。

## 安全决策

### HTML 预览

- 默认 `HTML_PREVIEW_ALLOW_SCRIPTS=false`。
- 默认 HTML 落地页使用 iframe + 严格 CSP（`default-src 'none'`、`frame-ancestors 'self'`、`form-action 'none'`、`base-uri 'none'`、`object-src 'none'`、`frame-src 'none'`），不添加 iframe `sandbox` 属性。原因是 Obscura 不渲染 sandbox iframe；脚本仍被 CSP 完全阻止，因此不会访问主站 DOM/存储。
- 开启脚本时，使用 `sandbox="allow-scripts"` iframe，并在 raw 响应上设置 `Content-Security-Policy: sandbox allow-scripts; ...`。
- 直接访问 `/s/:code/raw` 时同样受上述 CSP 约束。
- 不要把用户上传的 HTML 作为主站页面无 CSP 直接返回。

### 其他

- `secureHeaders` 全局关闭 `xFrameOptions`、`crossOriginResourcePolicy`、`crossOriginOpenerPolicy`；页面通过 `pageHeaders` 自行设置 `X-Frame-Options: SAMEORIGIN`，raw 文件不设置 XFO，避免 sandbox iframe 被拦截。
- 任意文件强制 `Content-Disposition: attachment`；图片/视频/音频 inline；视频/音频支持 Range。
- SVG 通过 `<img>` 预览，不直接作为顶层脚本执行。
- 存储路径由服务端生成，不使用用户文件名拼接路径；`resolveStoragePath` 检查路径前缀。
- URL 只允许 `http/https`，拒绝带用户名/密码的 URL；不服务端抓取目标 URL。
- 创建接口按 IP 限流（默认 30 次/分钟），使用 `getConnInfo`；`TRUST_PROXY=true` 时读取 `X-Forwarded-For`。
- 公开部署建议加反向代理认证与磁盘配额。

## 前端约定

- 产品名：`CapsuLink`
- 动作/按钮：`CapsuShare`
- 生成物：`CapsuShare link`
- 组件名：`CapsuShareButton.vue`
- 事件名：`capsushare:create`
- 文案常量在 `apps/web/src/lib/copy.ts`，不要散落硬编码：
  - 主按钮：`CapsuShare`
  - 提交中：`CapsuSharing...`
  - 按钮下方：`创建短链并分享`
  - hover：`Create a short link for any file or URL`（使用原生 `title`）
  - 空状态：`粘贴链接或上传文件，点击 CapsuShare 生成你的分享入口。`
  - 成功：`CapsuShare 已创建，链接已复制`
  - 失败：`CapsuShare 创建失败，请重试`
- 转跳中继页开关使用 Reka UI vapor `SwitchRoot` / `SwitchThumb`。
- 过期时间使用胶囊按钮：永不过期 / 1 小时 / 1 天 / 7 天 / 30 天 / 自定义。
- 文件模式使用拖拽/点击上传，图片/视频/音频本地预览；HTML 不在创建页执行。
- 结果卡片显示短链、复制、打开、过期/中继页/大小/MIME；HTML 只提示到隔离预览页打开。
- 所有组件使用 `<script setup vapor lang="ts">`。

## Vapor / tsrs 约束

- Vue 3.6 RC 的 `vue` 主入口不导出 Vapor API；`vite.config.ts` 将 `vue` alias 到 `vue/dist/vue.runtime-with-vapor.esm-browser.js`，并用 `apps/web/src/types/vue-vapor.d.ts` 做类型合并。
- 不要把 `vue` 指向 `@vue/runtime-vapor`：它不重新导出 `ref`、`computed`、`h`、`defineComponent`，Vue Router 主包会解析失败。
- Vue Router 5 的 Vapor 入口仍引入部分 VDOM 组件，当前构建不是严格零 VDOM 字节。
- 当前 Android 内核下 tsrs compressed-ptrs 会因固定 32 GiB 地址范围 abort；根 `vite.config.ts` 的 `lint.options.typeAware` / `typeCheck` 必须保持 `false`。
- 本机类型检查使用 `tsc --runExternalCode` 或 `~/.local/bin/tsrs`；`node_modules/.bin/tsrs` 是 compressed-ptrs 版本，本机不可用。
- CI 在 ubuntu-latest x86_64 上使用 Vite+ 内置 tsrs，可运行 `vp lint --type-aware` 与 `tsrs --noEmit`。

## 设计与视觉

- Shadcn Like：中性色、低饱和度、细边框、大圆角、轻阴影。
- 字体：`"HarmonyOS Sans SC", system-ui, sans-serif`。
- 图标：内联 SVG，不使用依赖 VDOM 的图标组件库。
- 按钮胶囊使用 `rounded-[999px]`；Obscura 会把 `rounded-full` 的 `2147483647px` 渲染为 0。
- 移动端 390px、桌面 1440px 均不得横向溢出。
- Obscura 不渲染 iframe 内容；HTML 落地页 iframe 截图为空白属于工具限制，直接访问 `/s/:code/raw` 或关闭中继页可验证 HTML 渲染。

## 验证

```bash
pnpm check:full
pnpm typecheck
pnpm test
pnpm build
```

运行时：

```bash
pnpm dev
curl http://127.0.0.1:3001/api/health
```

视觉验证：

```bash
VERIFY_URL=http://127.0.0.1:5173/ VERIFY_MOUNT='#app' VERIFY_FULL=1 \
  node ~/.config/opencode/scripts/verify-ui.mjs
```

必须确认：无 console error、`overflowX = 0`、中文不是方框、CapsuShare 表单可用、成功 toast 文案正确。

## 交付

- GitHub Actions：`.github/workflows/ci.yml`，使用 `voidzero-dev/setup-vp@v1.22.0`。
- Docker：多阶段构建，Vite+ 1.9.0 构建阶段 + `node:24-slim` 运行阶段，Hono 托管静态文件；`PUBLIC_BASE_URL` 需按部署域名覆盖。
- Git 提交信息使用单行 Apache 规范。
