<script setup vapor lang="ts">
import type { AdminLink } from '@capsulink/shared'
import { useI18n } from '../composables/useI18n'
import { formatDateTime, formatExpiry } from '../lib/format'

defineProps<{
  links: AdminLink[]
  pendingDelete: string | null
}>()

const emit = defineEmits<{
  copy: [link: AdminLink]
  delete: [link: AdminLink]
  cancelDelete: []
}>()

const { t, locale } = useI18n()

function dateLabel(value: string | null): string {
  return formatDateTime(value, locale.value)
}

function expiryLabel(value: string | null): string {
  return value ? formatExpiry(value, locale.value) : t('admin.never')
}
</script>

<template>
  <div>
    <div
      class="hidden border-b border-neutral-200 px-2 py-2 text-xs font-medium text-neutral-500 lg:grid lg:grid-cols-[7rem_minmax(0,1fr)_4rem_10rem_22rem] lg:gap-4"
    >
      <span>{{ t('analytics.code') }}</span>
      <span>{{ t('admin.target') }}</span>
      <span class="text-right">{{ t('admin.visits') }}</span>
      <span>{{ t('admin.created') }}</span>
      <span class="text-right">{{ t('admin.actions') }}</span>
    </div>

    <div
      v-for="link in links"
      :key="link.code"
      class="grid gap-3 border-b border-neutral-200 py-4 transition-colors hover:bg-neutral-50 lg:grid-cols-[7rem_minmax(0,1fr)_4rem_10rem_22rem] lg:items-center lg:gap-4"
    >
      <div class="min-w-0">
        <a
          :href="link.shortUrl"
          target="_blank"
          rel="noreferrer"
          class="font-mono text-sm font-semibold text-neutral-950 underline decoration-neutral-300 underline-offset-4 hover:text-neutral-700"
        >
          {{ link.code }}
        </a>
      </div>

      <div class="min-w-0 overflow-hidden">
        <p class="w-full truncate text-sm text-neutral-700" :title="link.targetUrl">
          {{ link.targetUrl }}
        </p>
        <p class="mt-1 text-xs text-neutral-500">
          {{ t('admin.expires') }} {{ expiryLabel(link.expiresAt) }} ·
          {{ link.interstitial ? t('admin.interstitialOn') : t('admin.interstitialOff') }}
          <template v-if="link.lastAccessedAt">
            · {{ t('admin.lastAccess') }} {{ dateLabel(link.lastAccessedAt) }}
          </template>
        </p>
      </div>

      <div class="text-xs text-neutral-600 lg:text-right">
        <span class="mr-1 lg:hidden">{{ t('admin.visits') }}</span>
        <span class="tabular-nums">{{ link.accessCount }}</span>
      </div>

      <div class="text-xs text-neutral-500">
        <span class="lg:hidden">{{ t('admin.created') }} </span>
        {{ dateLabel(link.createdAt) }}
      </div>

      <div class="flex flex-wrap gap-2 lg:justify-end">
        <button
          type="button"
          class="inline-flex h-10 min-w-[5.5rem] items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-500 lg:h-9 lg:min-w-[5rem]"
          @click="emit('copy', link)"
        >
          <i class="hm-copy text-sm" aria-hidden="true"></i>
          {{ t('admin.copy') }}
        </button>
        <a
          :href="link.shortUrl"
          target="_blank"
          rel="noreferrer"
          class="inline-flex h-10 min-w-[5.5rem] items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-500 lg:h-9 lg:min-w-[5rem]"
        >
          <i class="hm-arrow-right text-sm" aria-hidden="true"></i>
          {{ t('admin.open') }}
        </a>
        <button
          type="button"
          class="inline-flex h-10 min-w-[5.5rem] items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-3 text-xs font-medium transition lg:h-9 lg:min-w-[5rem]"
          :class="
            pendingDelete === link.code
              ? 'border-neutral-950 bg-neutral-950 text-white'
              : 'border-neutral-300 bg-white text-neutral-700 hover:border-neutral-500'
          "
          @click="emit('delete', link)"
        >
          <i
            :class="pendingDelete === link.code ? 'hm-confirm' : 'hm-delete'"
            class="text-sm"
            aria-hidden="true"
          ></i>
          {{ pendingDelete === link.code ? t('admin.deleteConfirm') : t('admin.delete') }}
        </button>
        <button
          v-if="pendingDelete === link.code"
          type="button"
          class="inline-flex h-10 min-w-[5.5rem] items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-500 lg:h-9 lg:min-w-[5rem]"
          @click="emit('cancelDelete')"
        >
          <i class="hm-close text-sm" aria-hidden="true"></i>
          {{ t('admin.cancel') }}
        </button>
      </div>
    </div>
  </div>
</template>
