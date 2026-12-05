<script setup vapor lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import type { Link } from '@capsulink/shared'
import { useI18n } from '../composables/useI18n'
import { copyText } from '../lib/clipboard'
import { formatExpiry } from '../lib/format'

const props = defineProps<{
  link: Link
}>()

const emit = defineEmits<{
  notify: [type: 'success' | 'error', message: string]
}>()

const { t, locale } = useI18n()
const copied = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | undefined

const expiryLabel = computed(() =>
  props.link.expiresAt
    ? t('result.expires', {
        value: formatExpiry(props.link.expiresAt, locale.value),
      })
    : null,
)

function resetTimer() {
  if (copyTimer) {
    clearTimeout(copyTimer)
    copyTimer = undefined
  }
}

watch(
  () => props.link.code,
  () => {
    resetTimer()
    copied.value = false
  },
)

onUnmounted(resetTimer)

async function copyShort() {
  const ok = await copyText(props.link.shortUrl)
  emit('notify', ok ? 'success' : 'error', ok ? t('toast.copied') : t('toast.copyFailed'))
  if (ok) {
    copied.value = true
    if (copyTimer) {
      clearTimeout(copyTimer)
    }
    copyTimer = setTimeout(() => {
      copied.value = false
    }, 1600)
  }
}
</script>

<template>
  <section class="grid gap-3 border-t border-neutral-200 pt-4">
    <h2 class="text-lg font-semibold tracking-tight text-neutral-950">
      {{ t('result.urlTitle') }}
    </h2>

    <div class="flex flex-wrap items-center gap-2 rounded-md bg-neutral-50 p-2 pl-3">
      <a
        :href="link.shortUrl"
        target="_blank"
        rel="noreferrer"
        class="min-w-0 flex-1 truncate font-mono text-sm text-neutral-800 underline decoration-neutral-300 underline-offset-4 hover:text-neutral-950"
      >
        {{ link.shortUrl }}
      </a>
      <button
        type="button"
        class="inline-flex h-9 min-w-[5rem] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-neutral-950 px-3 text-xs font-semibold text-white transition hover:bg-neutral-800"
        @click="copyShort"
      >
        <i :class="copied ? 'hm-confirm' : 'hm-copy'" class="text-sm" aria-hidden="true"></i>
        {{ copied ? t('result.copied') : t('result.copy') }}
      </button>
    </div>

    <p v-if="expiryLabel" class="text-xs text-neutral-500">{{ expiryLabel }}</p>

    <div class="flex flex-wrap gap-2">
      <a
        :href="link.shortUrl"
        target="_blank"
        rel="noreferrer"
        class="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-800 transition hover:border-neutral-500"
      >
        <i class="hm-arrow-right text-sm" aria-hidden="true"></i>
        {{ t('result.open') }}
      </a>
    </div>
  </section>
</template>
