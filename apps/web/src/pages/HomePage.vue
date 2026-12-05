<script setup vapor lang="ts">
import { onMounted, ref } from 'vue'
import type { Link, PublicConfig } from '@capsulink/shared'
import CapsuShareForm from '../components/CapsuShareForm.vue'
import ResultCard from '../components/ResultCard.vue'
import ToastStack from '../components/ToastStack.vue'
import { useToast } from '../composables/useToast'
import { getConfig } from '../lib/api'
import { copyText } from '../lib/clipboard'
import { COPY } from '../lib/copy'

const config = ref<PublicConfig | null>(null)
const configError = ref<string | null>(null)
const result = ref<Link | null>(null)
const { toasts, push, dismiss } = useToast()

async function loadConfig() {
  try {
    config.value = await getConfig()
    configError.value = null
  } catch {
    configError.value = '无法读取服务配置，将使用默认上传限制。'
  }
}

function handleCreated(link: Link, copied: boolean) {
  result.value = link
  push('success', copied ? COPY.success : COPY.successManualCopy)
}

function handleError(_message: string) {
  push('error', COPY.failure)
}

async function copyResult() {
  if (!result.value) {
    return
  }
  const copied = await copyText(result.value.shortUrl)
  push(copied ? 'success' : 'error', copied ? COPY.success : COPY.copyFailed)
}

onMounted(loadConfig)
</script>

<template>
  <section class="grid gap-10">
    <div class="max-w-2xl">
      <p class="mb-4 text-xs font-medium uppercase tracking-[0.2em] text-stone-500">CapsuShare</p>
      <h1 class="text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl">
        把链接和文件收进胶囊。
      </h1>
      <p class="mt-5 text-base leading-7 text-stone-600">
        用 CapsuShare 把任意链接、图片、视频、音频或 HTML 变成一个短小的分享入口。
        自定义短码、转跳中继页和过期时间，都由你决定。
      </p>
      <div class="mt-5 flex flex-wrap gap-2 text-xs text-stone-500">
        <span class="rounded-[999px] border border-stone-200 bg-white px-3 py-1">自定义短码</span>
        <span class="rounded-[999px] border border-stone-200 bg-white px-3 py-1">转跳中继页</span>
        <span class="rounded-[999px] border border-stone-200 bg-white px-3 py-1">过期时间</span>
        <span class="rounded-[999px] border border-stone-200 bg-white px-3 py-1"
          >HTML 隔离预览</span
        >
      </div>
    </div>

    <p
      v-if="configError"
      class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
    >
      {{ configError }}
    </p>

    <CapsuShareForm :config="config" @created="handleCreated" @error="handleError" />

    <ResultCard v-if="result" :link="result" @copy="copyResult" />

    <ToastStack :toasts="toasts" @dismiss="dismiss" />
  </section>
</template>
