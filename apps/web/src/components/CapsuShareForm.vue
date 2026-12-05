<script setup vapor lang="ts">
import { computed, ref } from 'vue'
import type { Link, PublicConfig } from '@capsulink/shared'
import { SwitchRoot, SwitchThumb } from 'reka-ui/vapor'
import CapsuShareButton from './CapsuShareButton.vue'
import { useI18n } from '../composables/useI18n'
import { ApiClientError, createUrlLink } from '../lib/api'
import { copyText } from '../lib/clipboard'
import { messageForError } from '../lib/errors'

const props = defineProps<{
  config: PublicConfig | null
}>()

const emit = defineEmits<{
  created: [link: Link, copied: boolean]
  error: [message: string]
  unauthorized: []
}>()

const { t } = useI18n()

const url = ref('')
const code = ref('')
const interstitial = ref(false)
const expiry = ref('never')
const expiryOpen = ref(false)
const customExpiry = ref('')
const loading = ref(false)
const inlineError = ref<string | null>(null)

const databaseConfigured = computed(() => props.config?.databaseConfigured ?? true)
const maxUrlLength = computed(() => props.config?.maxUrlLength ?? 2048)
const defaultCodeLength = computed(() => props.config?.defaultCodeLength ?? 6)
const hasInput = computed(() => url.value.trim().length > 0)

const expiryOptions = computed(() => [
  { value: 'never', label: t('form.expiryNever') },
  { value: '1h', label: t('form.expiry1h') },
  { value: '1d', label: t('form.expiry1d') },
  { value: '7d', label: t('form.expiry7d') },
  { value: '30d', label: t('form.expiry30d') },
  { value: 'custom', label: t('form.expiryCustom') },
])

const durationMs: Record<string, number> = {
  '1h': 60 * 60 * 1000,
  '1d': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
}

const selectedExpiryLabel = computed(
  () => expiryOptions.value.find((option) => option.value === expiry.value)?.label ?? '',
)

function selectExpiry(value: string) {
  expiry.value = value
  expiryOpen.value = false
}

function resolveExpiresAt(): string | null {
  if (expiry.value === 'never') {
    return null
  }

  if (expiry.value === 'custom') {
    if (!customExpiry.value) {
      throw new Error(t('form.customExpiryRequired'))
    }
    const date = new Date(customExpiry.value)
    if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
      throw new Error(t('form.invalidExpiry'))
    }
    return date.toISOString()
  }

  const duration = durationMs[expiry.value]
  if (!duration) {
    throw new Error(t('form.invalidExpiry'))
  }
  return new Date(Date.now() + duration).toISOString()
}

function validate(): string | null {
  const codeValue = code.value.trim()
  if (codeValue && !/^[A-Za-z0-9]{4,32}$/.test(codeValue)) {
    return t('form.invalidCode')
  }

  const value = url.value.trim()
  if (!value) {
    return t('form.invalidUrl')
  }
  if (value.length > maxUrlLength.value) {
    return t('form.maxUrl', { max: maxUrlLength.value })
  }
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return t('form.invalidUrl')
    }
  } catch {
    return t('form.invalidUrl')
  }

  try {
    resolveExpiresAt()
  } catch (cause) {
    return cause instanceof Error ? cause.message : t('form.invalidExpiry')
  }

  return null
}

async function handleCreate() {
  if (loading.value) {
    return
  }

  expiryOpen.value = false

  if (!databaseConfigured.value) {
    inlineError.value = t('form.databaseUnavailable')
    emit('error', t('toast.failure'))
    return
  }

  const validation = validate()
  if (validation) {
    inlineError.value = validation
    emit('error', t('toast.failure'))
    return
  }

  loading.value = true
  inlineError.value = null

  try {
    const codeValue = code.value.trim() || undefined
    const link = await createUrlLink({
      url: url.value.trim(),
      ...(codeValue ? { code: codeValue } : {}),
      interstitial: interstitial.value,
      expiresAt: resolveExpiresAt(),
    })

    const copied = await copyText(link.shortUrl)
    emit('created', link, copied)
    url.value = ''
    code.value = ''
    expiry.value = 'never'
    customExpiry.value = ''
  } catch (cause) {
    const message = cause instanceof ApiClientError ? messageForError(cause, t) : t('error.generic')
    inlineError.value = message
    emit('error', t('toast.failure'))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form class="grid min-w-0 gap-5" @submit.prevent="handleCreate">
    <div class="min-w-0">
      <label for="capsushare-url" class="mb-2 block text-sm font-medium text-neutral-800">
        {{ t('form.urlLabel') }}
      </label>
      <input
        id="capsushare-url"
        v-model="url"
        type="url"
        inputmode="url"
        autocomplete="off"
        autofocus
        :placeholder="t('form.urlPlaceholder')"
        :disabled="loading"
        class="h-11 w-full min-w-0 max-w-full rounded-md border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-neutral-500 focus:bg-white disabled:opacity-60"
      />
      <p v-if="!hasInput" class="mt-3 text-sm leading-6 text-neutral-500">
        {{ t('form.empty') }}
      </p>
    </div>

    <div class="grid min-w-0 gap-4 sm:grid-cols-2">
      <div class="min-w-0">
        <label for="capsushare-code" class="mb-2 block text-sm font-medium text-neutral-800">
          {{ t('form.codeLabel') }}
        </label>
        <div
          class="flex h-11 min-w-0 items-center rounded-md border border-neutral-200 bg-neutral-50 px-3 transition focus-within:border-neutral-500 focus-within:bg-white"
        >
          <span class="shrink-0 font-mono text-sm text-neutral-400">/s/</span>
          <input
            id="capsushare-code"
            v-model="code"
            type="text"
            maxlength="32"
            autocomplete="off"
            spellcheck="false"
            :disabled="loading"
            class="min-w-0 flex-1 bg-transparent px-1 font-mono text-sm text-neutral-950 outline-none disabled:opacity-60"
          />
        </div>
        <p class="mt-1.5 text-xs leading-5 text-neutral-500">
          {{ t('form.codeHint', { length: defaultCodeLength }) }}
        </p>
      </div>

      <div class="min-w-0">
        <span class="mb-2 block text-sm font-medium text-neutral-800">
          {{ t('form.expiryLabel') }}
        </span>
        <div class="relative">
          <button
            id="capsushare-expiry"
            type="button"
            class="flex h-11 w-full min-w-0 items-center justify-between gap-2 whitespace-nowrap rounded-md border border-neutral-200 bg-neutral-50 px-3 text-left text-sm text-neutral-950 outline-none transition hover:border-neutral-400 focus:border-neutral-500 focus:bg-white disabled:opacity-60"
            :disabled="loading"
            aria-haspopup="listbox"
            :aria-expanded="expiryOpen"
            @click="expiryOpen = !expiryOpen"
          >
            <span>{{ selectedExpiryLabel }}</span>
            <i class="hm-arrow-down text-sm text-neutral-500" aria-hidden="true"></i>
          </button>
          <div v-if="expiryOpen" class="fixed inset-0 z-10" @click="expiryOpen = false"></div>
          <div
            v-if="expiryOpen"
            class="absolute left-0 right-0 z-20 mt-1 rounded-md border border-neutral-200 bg-white p-1 shadow-lg"
            role="listbox"
          >
            <button
              v-for="option in expiryOptions"
              :key="option.value"
              type="button"
              role="option"
              class="flex h-9 w-full items-center whitespace-nowrap rounded px-2 text-left text-sm transition"
              :class="
                expiry === option.value
                  ? 'bg-neutral-950 text-white'
                  : 'text-neutral-800 hover:bg-neutral-100'
              "
              :aria-selected="expiry === option.value"
              @click="selectExpiry(option.value)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>
        <input
          v-if="expiry === 'custom'"
          v-model="customExpiry"
          type="datetime-local"
          :disabled="loading"
          class="mt-2 h-11 w-full min-w-0 max-w-full rounded-md border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-950 outline-none transition focus:border-neutral-500 focus:bg-white disabled:opacity-60"
        />
      </div>
    </div>

    <div
      class="flex min-w-0 flex-wrap items-center justify-between gap-4 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3"
    >
      <label for="capsushare-interstitial" class="text-sm font-medium text-neutral-800">
        {{ t('form.interstitial') }}
      </label>
      <SwitchRoot
        id="capsushare-interstitial"
        :model-value="interstitial"
        :disabled="loading"
        class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-md border border-neutral-300 bg-neutral-200 transition data-[state=checked]:border-neutral-950 data-[state=checked]:bg-neutral-950 disabled:cursor-not-allowed disabled:opacity-60"
        @update:model-value="interstitial = $event"
      >
        <SwitchThumb
          class="block h-5 w-5 translate-x-0.5 rounded-sm bg-white transition data-[state=checked]:translate-x-[1.15rem]"
        />
      </SwitchRoot>
    </div>

    <p
      v-if="inlineError"
      class="mt-4 flex min-w-0 items-start gap-2 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm leading-6 text-neutral-800"
      role="alert"
    >
      <i class="hm-fail mt-0.5 text-base text-neutral-600" aria-hidden="true"></i>
      <span>{{ inlineError }}</span>
    </p>

    <div class="flex min-w-0 flex-wrap items-end justify-between gap-4">
      <CapsuShareButton
        :loading="loading"
        :disabled="!databaseConfigured"
        @capsushare:create="handleCreate"
      />
      <p class="min-w-0 max-w-xs text-right text-xs leading-5 text-neutral-500">
        {{ t('form.maxUrl', { max: maxUrlLength }) }}
      </p>
    </div>
  </form>
</template>
