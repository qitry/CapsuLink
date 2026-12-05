<script setup vapor lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import type { Link, PublicConfig } from '@capsulink/shared'
import { SwitchRoot, SwitchThumb } from 'reka-ui/vapor'
import CapsuShareButton from './CapsuShareButton.vue'
import FileDropZone from './FileDropZone.vue'
import { ApiClientError, createFileLink, createUrlLink } from '../lib/api'
import { copyText } from '../lib/clipboard'
import { COPY } from '../lib/copy'
import { formatBytes, isPreviewable, previewKind } from '../lib/files'

const props = defineProps<{
  config: PublicConfig | null
}>()

const emit = defineEmits<{
  created: [link: Link, copied: boolean]
  error: [message: string]
}>()

const mode = ref<'url' | 'file'>('url')
const url = ref('')
const file = ref<File | null>(null)
const code = ref('')
const interstitial = ref(true)
const expiry = ref<ExpiryValue>('never')
const customExpiry = ref('')
const loading = ref(false)
const inlineError = ref<string | null>(null)
const objectUrl = ref<string | null>(null)

const expiryOptions = [
  { value: 'never', label: '永不过期' },
  { value: '1h', label: '1 小时' },
  { value: '1d', label: '1 天' },
  { value: '7d', label: '7 天' },
  { value: '30d', label: '30 天' },
  { value: 'custom', label: '自定义' },
] as const

type ExpiryValue = (typeof expiryOptions)[number]['value']

const durationMs: Record<Exclude<ExpiryValue, 'never' | 'custom'>, number> = {
  '1h': 60 * 60 * 1000,
  '1d': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
}

const maxBytes = computed(() => props.config?.maxUploadBytes ?? 100 * 1024 * 1024)
const maxUrlLength = computed(() => props.config?.maxUrlLength ?? 2048)
const defaultCodeLength = computed(() => props.config?.defaultCodeLength ?? 6)
const selectedKind = computed(() => (file.value ? previewKind(file.value) : null))
const hasInput = computed(() =>
  mode.value === 'url' ? url.value.trim().length > 0 : file.value !== null,
)

watch(file, (next) => {
  if (objectUrl.value) {
    URL.revokeObjectURL(objectUrl.value)
  }
  objectUrl.value = next && isPreviewable(next) ? URL.createObjectURL(next) : null
})

onUnmounted(() => {
  if (objectUrl.value) {
    URL.revokeObjectURL(objectUrl.value)
  }
})

function resolveExpiresAt(): string | null {
  if (expiry.value === 'never') {
    return null
  }

  if (expiry.value === 'custom') {
    if (!customExpiry.value) {
      throw new Error('请选择自定义过期时间')
    }
    const date = new Date(customExpiry.value)
    if (Number.isNaN(date.getTime())) {
      throw new Error('过期时间格式不正确')
    }
    if (date.getTime() <= Date.now()) {
      throw new Error('过期时间必须晚于当前时间')
    }
    return date.toISOString()
  }

  return new Date(Date.now() + durationMs[expiry.value]).toISOString()
}

function validate(): string | null {
  const codeValue = code.value.trim()
  if (codeValue && !/^[A-Za-z0-9]{4,32}$/.test(codeValue)) {
    return '短码只能包含 A-Z、a-z、0-9，长度 4-32 位'
  }

  if (mode.value === 'url') {
    const value = url.value.trim()
    if (!value) {
      return '请先粘贴一个链接'
    }
    if (value.length > maxUrlLength.value) {
      return `链接不能超过 ${maxUrlLength.value} 个字符`
    }
    try {
      const parsed = new URL(value)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return '只支持 http/https 链接'
      }
    } catch {
      return '请输入有效的 http/https 链接'
    }
  } else {
    const selected = file.value
    if (!selected) {
      return '请先选择一个文件'
    }
    if (selected.size === 0) {
      return '不能上传空文件'
    }
    if (selected.size > maxBytes.value) {
      return `文件不能超过 ${formatBytes(maxBytes.value)}`
    }
  }

  try {
    resolveExpiresAt()
  } catch (cause) {
    return cause instanceof Error ? cause.message : '过期时间不正确'
  }

  return null
}

async function handleCreate() {
  if (loading.value) {
    return
  }

  const validation = validate()
  if (validation) {
    inlineError.value = validation
    emit('error', COPY.failure)
    return
  }

  loading.value = true
  inlineError.value = null

  try {
    const codeValue = code.value.trim() || undefined
    const expiresAt = resolveExpiresAt()

    const link =
      mode.value === 'url'
        ? await createUrlLink({
            url: url.value.trim(),
            ...(codeValue ? { code: codeValue } : {}),
            interstitial: interstitial.value,
            expiresAt,
          })
        : await createFileLink(file.value as File, {
            ...(codeValue ? { code: codeValue } : {}),
            interstitial: interstitial.value,
            expiresAt,
          })

    const copied = await copyText(link.shortUrl)
    emit('created', link, copied)
    url.value = ''
    file.value = null
    code.value = ''
  } catch (cause) {
    const message = cause instanceof ApiClientError ? cause.message : '网络异常，请稍后再试'
    inlineError.value = message
    emit('error', COPY.failure)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form
    class="rounded-[28px] border border-stone-200 bg-white p-5 shadow-sm sm:p-8"
    @submit.prevent="handleCreate"
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="inline-flex rounded-[999px] bg-stone-100 p-1">
        <button
          type="button"
          class="min-w-[4.5rem] shrink-0 whitespace-nowrap rounded-[999px] px-4 py-2 text-sm font-medium transition"
          :class="
            mode === 'url'
              ? 'bg-white text-stone-900 shadow-sm'
              : 'text-stone-500 hover:text-stone-800'
          "
          @click="mode = 'url'"
        >
          链接
        </button>
        <button
          type="button"
          class="min-w-[4.5rem] shrink-0 whitespace-nowrap rounded-[999px] px-4 py-2 text-sm font-medium transition"
          :class="
            mode === 'file'
              ? 'bg-white text-stone-900 shadow-sm'
              : 'text-stone-500 hover:text-stone-800'
          "
          @click="mode = 'file'"
        >
          文件
        </button>
      </div>
      <p class="text-xs text-stone-400">链接、图片、视频、音频、HTML 或任意文件</p>
    </div>

    <div class="mt-6">
      <div v-if="mode === 'url'">
        <label for="capsushare-url" class="mb-2 block text-sm font-medium text-stone-700">
          粘贴链接
        </label>
        <input
          id="capsushare-url"
          v-model="url"
          type="url"
          inputmode="url"
          autocomplete="off"
          placeholder="https://example.com/article"
          class="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-stone-400 focus:bg-white"
        />
      </div>
      <FileDropZone
        v-else
        :file="file"
        :max-bytes="maxBytes"
        :disabled="loading"
        @update:file="file = $event"
      />

      <p v-if="!hasInput" class="mt-3 text-sm leading-6 text-stone-400">
        {{ COPY.empty }}
      </p>
    </div>

    <div
      v-if="file && objectUrl && (selectedKind === 'image' || selectedKind === 'svg')"
      class="mt-4 overflow-hidden rounded-2xl border border-stone-200 bg-stone-100"
    >
      <img :src="objectUrl" :alt="file.name" class="mx-auto max-h-64 w-full object-contain" />
    </div>
    <div
      v-else-if="file && objectUrl && selectedKind === 'video'"
      class="mt-4 overflow-hidden rounded-2xl border border-stone-200 bg-black"
    >
      <video :src="objectUrl" controls preload="metadata" class="mx-auto max-h-64 w-full"></video>
    </div>
    <div
      v-else-if="file && objectUrl && selectedKind === 'audio'"
      class="mt-4 rounded-2xl border border-stone-200 bg-stone-50 p-4"
    >
      <audio :src="objectUrl" controls preload="metadata" class="w-full"></audio>
    </div>
    <p
      v-else-if="file && selectedKind === 'html'"
      class="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800"
    >
      HTML 将在 CapsuLink 的沙箱预览页中打开，创建页不会执行其中的脚本。
    </p>

    <div class="mt-6 grid gap-5 sm:grid-cols-2">
      <div>
        <label for="capsushare-code" class="mb-2 block text-sm font-medium text-stone-700">
          自定义短码
        </label>
        <div
          class="flex items-center rounded-2xl border border-stone-200 bg-stone-50 px-4 transition focus-within:border-stone-400 focus-within:bg-white"
        >
          <span class="shrink-0 font-mono text-sm text-stone-400">/s/</span>
          <input
            id="capsushare-code"
            v-model="code"
            type="text"
            maxlength="32"
            autocomplete="off"
            spellcheck="false"
            class="min-w-0 flex-1 bg-transparent px-1 py-3 font-mono text-sm text-stone-900 outline-none"
          />
        </div>
        <p class="mt-2 text-xs text-stone-400">
          留空随机生成 {{ defaultCodeLength }} 位；支持 A-Z、a-z、0-9。
        </p>
      </div>

      <div>
        <span class="mb-2 block text-sm font-medium text-stone-700">过期时间</span>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="option in expiryOptions"
            :key="option.value"
            type="button"
            class="min-w-[4.5rem] shrink-0 whitespace-nowrap rounded-[999px] border px-3 py-2 text-xs font-medium transition"
            :class="
              expiry === option.value
                ? 'border-stone-900 bg-stone-900 text-stone-50'
                : 'border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-400 hover:text-stone-900'
            "
            @click="expiry = option.value"
          >
            {{ option.label }}
          </button>
        </div>
        <input
          v-if="expiry === 'custom'"
          v-model="customExpiry"
          type="datetime-local"
          class="mt-2 w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-sm text-stone-900 outline-none transition focus:border-stone-400 focus:bg-white"
        />
      </div>
    </div>

    <div
      class="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-4"
    >
      <div class="min-w-0">
        <label for="capsushare-interstitial" class="text-sm font-medium text-stone-800">
          开启转跳中继页
        </label>
        <p class="mt-1 text-xs leading-5 text-stone-500">
          访问者会先看到 CapsuLink 提示页，再前往目标地址或文件预览页。
        </p>
      </div>
      <SwitchRoot
        id="capsushare-interstitial"
        :model-value="interstitial"
        class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-[999px] border border-stone-300 bg-stone-200 transition data-[state=checked]:border-stone-900 data-[state=checked]:bg-stone-900"
        @update:model-value="interstitial = $event"
      >
        <SwitchThumb
          class="block h-5 w-5 translate-x-0.5 rounded-full bg-white shadow transition data-[state=checked]:translate-x-[1.35rem]"
        />
      </SwitchRoot>
    </div>

    <p
      v-if="inlineError"
      class="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800"
    >
      {{ inlineError }}
    </p>

    <div class="mt-6 flex flex-wrap items-end justify-between gap-4">
      <CapsuShareButton :loading="loading" @capsushare:create="handleCreate" />
      <p class="max-w-xs text-right text-xs leading-5 text-stone-400">
        文件最大 {{ formatBytes(maxBytes) }} · 链接最长 {{ maxUrlLength }} 字符
      </p>
    </div>
  </form>
</template>
