<script setup vapor lang="ts">
import { onMounted, ref } from 'vue'
import type { HealthResponse } from '@capsulink/shared'
import {
  TooltipContent,
  TooltipPortal,
  TooltipProvider,
  TooltipRoot,
  TooltipTrigger,
} from 'reka-ui/vapor'

const health = ref<HealthResponse | null>(null)
const error = ref<string | null>(null)
const loading = ref(true)

async function loadHealth() {
  loading.value = true
  error.value = null
  try {
    const response = await fetch('/api/health')
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    health.value = (await response.json()) as HealthResponse
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '无法连接后端'
  } finally {
    loading.value = false
  }
}

onMounted(loadHealth)
</script>

<template>
  <section class="grid gap-10">
    <div class="max-w-2xl">
      <p class="mb-4 text-xs font-medium uppercase tracking-[0.2em] text-stone-500">
        Full-stack scaffold
      </p>
      <h1 class="text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl">
        把链接收进胶囊。
      </h1>
      <p class="mt-5 text-base leading-7 text-stone-600">
        CapsuLink 是一个以 Vue 3.6 Vapor、Hono 与 LibSQL 构建的全栈项目脚手架。当前页面只验证
        前后端链路、数据库连接与 Vapor 渲染，业务模块将在后续迭代中加入。
      </p>
    </div>

    <div class="grid gap-4 sm:grid-cols-3">
      <article class="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        <p class="text-xs font-medium uppercase tracking-widest text-stone-400">Frontend</p>
        <p class="mt-3 text-lg font-semibold text-stone-900">Vue 3.6 RC</p>
        <p class="mt-2 text-sm leading-6 text-stone-500">Vapor Mode + Vue Router 5</p>
      </article>
      <article class="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        <p class="text-xs font-medium uppercase tracking-widest text-stone-400">Backend</p>
        <p class="mt-3 text-lg font-semibold text-stone-900">Hono</p>
        <p class="mt-2 text-sm leading-6 text-stone-500">Node 24 + zod</p>
      </article>
      <article class="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        <p class="text-xs font-medium uppercase tracking-widest text-stone-400">Database</p>
        <p class="mt-3 text-lg font-semibold text-stone-900">LibSQL</p>
        <p class="mt-2 text-sm leading-6 text-stone-500">@libsql/client 0.18</p>
      </article>
    </div>

    <section class="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 class="text-lg font-semibold text-stone-900">运行状态</h2>
          <p class="mt-1 text-sm text-stone-500">实时检查 API 与数据库连接。</p>
        </div>
        <TooltipProvider :delay-duration="200">
          <TooltipRoot>
            <span
              class="inline-flex [&_button]:min-w-[6.5rem] [&_button]:shrink-0 [&_button]:whitespace-nowrap [&_button]:rounded-[999px] [&_button]:border [&_button]:border-stone-300 [&_button]:bg-stone-50 [&_button]:px-4 [&_button]:py-2 [&_button]:text-sm [&_button]:font-medium [&_button]:text-stone-700 [&_button]:transition [&_button]:hover:border-stone-400 [&_button]:hover:bg-stone-100"
              @click="loadHealth"
            >
              <TooltipTrigger>
                {{ loading ? '检查中…' : '重新检查' }}
              </TooltipTrigger>
            </span>
            <TooltipPortal>
              <TooltipContent
                side="bottom"
                :side-offset="8"
                class="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600 shadow-lg"
              >
                重新请求 /api/health
              </TooltipContent>
            </TooltipPortal>
          </TooltipRoot>
        </TooltipProvider>
      </div>

      <div class="mt-6 grid gap-3 text-sm sm:grid-cols-3">
        <div class="rounded-2xl bg-stone-50 p-4">
          <p class="text-stone-500">API</p>
          <p class="mt-1 font-medium" :class="health?.ok ? 'text-emerald-700' : 'text-stone-900'">
            {{ loading ? '…' : health?.ok ? '正常' : error ? '不可用' : '未知' }}
          </p>
        </div>
        <div class="rounded-2xl bg-stone-50 p-4">
          <p class="text-stone-500">Database</p>
          <p
            class="mt-1 font-medium"
            :class="health?.db === 'ok' ? 'text-emerald-700' : 'text-stone-900'"
          >
            {{ loading ? '…' : health?.db === 'ok' ? '已连接' : '未连接' }}
          </p>
        </div>
        <div class="rounded-2xl bg-stone-50 p-4">
          <p class="text-stone-500">Version</p>
          <p class="mt-1 font-medium text-stone-900">{{ health?.version ?? '—' }}</p>
        </div>
      </div>

      <p v-if="error" class="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
        无法访问 API：{{ error }}。请确认后端已启动，或稍后重试。
      </p>
      <p v-else-if="health" class="mt-4 text-xs text-stone-400">最近检查：{{ health.timestamp }}</p>
    </section>
  </section>
</template>
