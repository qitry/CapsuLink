<script setup vapor lang="ts">
import { computed } from 'vue'
import type { Link } from '@capsulink/shared'
import { formatBytes, formatExpiry, previewKindFromMime } from '../lib/files'

const props = defineProps<{
  link: Link
}>()

const emit = defineEmits<{
  copy: []
}>()

const rawUrl = computed(() => `${props.link.shortPath}/raw`)
const downloadUrl = computed(() => `${props.link.shortPath}/download`)
const kind = computed(() => previewKindFromMime(props.link.mimeType))
const sizeLabel = computed(() => (props.link.size === null ? null : formatBytes(props.link.size)))
</script>

<template>
  <section class="rounded-[28px] border border-stone-200 bg-white p-5 shadow-sm sm:p-8">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p class="text-xs font-medium uppercase tracking-[0.18em] text-stone-400">
          CapsuShare link
        </p>
        <h2 class="mt-2 text-xl font-semibold tracking-tight text-stone-900">
          {{ link.kind === 'url' ? '链接已收进胶囊' : '文件已收进胶囊' }}
        </h2>
      </div>
      <span
        class="rounded-[999px] border border-stone-200 bg-stone-50 px-3 py-1 text-xs text-stone-500"
      >
        {{ link.kind === 'url' ? '链接' : '文件' }}
      </span>
    </div>

    <div class="mt-5 flex flex-wrap items-center gap-2 rounded-2xl bg-stone-50 p-2 pl-4">
      <a
        :href="link.shortUrl"
        target="_blank"
        rel="noreferrer"
        class="min-w-0 flex-1 truncate font-mono text-sm text-stone-700 underline decoration-stone-300 underline-offset-4 hover:text-stone-950"
      >
        {{ link.shortUrl }}
      </a>
      <button
        type="button"
        class="min-w-[4.5rem] shrink-0 whitespace-nowrap rounded-[999px] bg-stone-900 px-4 py-2 text-xs font-semibold text-stone-50 transition hover:bg-stone-700"
        @click="emit('copy')"
      >
        复制
      </button>
    </div>

    <div class="mt-4 flex flex-wrap gap-2 text-xs text-stone-500">
      <span class="rounded-[999px] border border-stone-200 px-3 py-1">
        过期：{{ formatExpiry(link.expiresAt) }}
      </span>
      <span class="rounded-[999px] border border-stone-200 px-3 py-1">
        中继页：{{ link.interstitial ? '已开启' : '已关闭' }}
      </span>
      <span v-if="sizeLabel" class="rounded-[999px] border border-stone-200 px-3 py-1">
        {{ sizeLabel }}
      </span>
      <span v-if="link.mimeType" class="rounded-[999px] border border-stone-200 px-3 py-1">
        {{ link.mimeType }}
      </span>
    </div>

    <div v-if="link.kind === 'file'" class="mt-5">
      <div
        v-if="kind === 'image' || kind === 'svg'"
        class="overflow-hidden rounded-2xl border border-stone-200 bg-stone-100"
      >
        <img
          :src="rawUrl"
          :alt="link.fileName ?? link.title"
          class="mx-auto max-h-[420px] w-full object-contain"
        />
      </div>
      <div
        v-else-if="kind === 'video'"
        class="overflow-hidden rounded-2xl border border-stone-200 bg-black"
      >
        <video
          :src="rawUrl"
          controls
          preload="metadata"
          class="mx-auto max-h-[420px] w-full"
        ></video>
      </div>
      <div v-else-if="kind === 'audio'" class="rounded-2xl border border-stone-200 bg-stone-50 p-4">
        <audio :src="rawUrl" controls preload="metadata" class="w-full"></audio>
      </div>
      <p
        v-else-if="kind === 'html'"
        class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800"
      >
        HTML 文件会在 CapsuLink 的隔离预览页中打开，创建页不会执行其中的脚本。
      </p>
      <div
        v-else
        class="rounded-2xl border border-stone-200 bg-stone-50 px-4 py-6 text-center text-sm text-stone-500"
      >
        该文件类型不支持在线预览，请下载后查看。
      </div>
    </div>

    <div class="mt-5 flex flex-wrap gap-2">
      <a
        :href="link.shortUrl"
        target="_blank"
        rel="noreferrer"
        class="rounded-[999px] bg-stone-900 px-4 py-2 text-xs font-semibold text-stone-50 transition hover:bg-stone-700"
      >
        打开 CapsuShare link
      </a>
      <a
        v-if="link.kind === 'file'"
        :href="downloadUrl"
        class="rounded-[999px] border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 transition hover:border-stone-400 hover:bg-stone-50"
      >
        下载文件
      </a>
    </div>
  </section>
</template>
