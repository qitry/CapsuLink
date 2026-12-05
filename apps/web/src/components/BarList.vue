<script setup vapor lang="ts">
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n'
import type { BarItem } from '../lib/bar'
import { formatNumber } from '../lib/format'

const props = defineProps<{
  items: BarItem[]
  emptyLabel?: string
}>()

const { t, locale } = useI18n()
const max = computed(() => Math.max(1, ...props.items.map((item) => item.value)))

function formatCount(value: number): string {
  return formatNumber(value, locale.value)
}
</script>

<template>
  <div v-if="items.length === 0" class="text-sm text-neutral-500">
    {{ emptyLabel ?? t('analytics.noData') }}
  </div>
  <div v-else class="grid gap-2.5">
    <div v-for="(item, index) in items" :key="`${item.label}-${index}`" class="grid gap-1">
      <div class="flex items-baseline justify-between gap-3 text-sm">
        <span class="truncate text-neutral-800">{{ item.label }}</span>
        <span class="shrink-0 tabular-nums text-neutral-500">
          {{ formatCount(item.value) }}
        </span>
      </div>
      <div class="h-1.5 overflow-hidden rounded-sm bg-neutral-100">
        <div class="h-full bg-neutral-900" :style="{ width: `${(item.value / max) * 100}%` }"></div>
      </div>
      <span v-if="item.hint" class="text-xs text-neutral-500">{{ item.hint }}</span>
    </div>
  </div>
</template>
