<script setup vapor lang="ts">
import { computed } from 'vue'
import { worldMap } from '../lib/countries'
import { useI18n } from '../composables/useI18n'

const props = defineProps<{
  data: Array<{ country: string; visits: number }>
}>()

const { t } = useI18n()

const counts = computed(
  () => new Map(props.data.map((item) => [item.country.toLowerCase(), item.visits])),
)
const max = computed(() => Math.max(1, ...counts.value.values()))
const palette = ['#d4d4d4', '#a3a3a3', '#737373', '#404040', '#0a0a0a']

function visitsFor(code: string): number {
  return counts.value.get(code.toLowerCase()) ?? 0
}

function fillFor(code: string): string {
  const visits = visitsFor(code)
  if (visits === 0) {
    return '#e5e5e5'
  }
  const bucket = Math.min(palette.length - 1, Math.floor((visits / max.value) * palette.length))
  return palette[bucket] ?? '#e5e5e5'
}
</script>

<template>
  <div>
    <svg
      :viewBox="worldMap.viewBox"
      class="h-auto w-full"
      role="img"
      :aria-label="t('analytics.countries')"
    >
      <path
        v-for="location in worldMap.locations"
        :key="location.id"
        :d="location.path"
        :fill="fillFor(location.id)"
        stroke="#ffffff"
        stroke-width="0.5"
        vector-effect="non-scaling-stroke"
      >
        <title>{{ location.name }}: {{ visitsFor(location.id) }}</title>
      </path>
    </svg>
    <div class="mt-3 flex items-center gap-2 text-xs text-neutral-500">
      <span>{{ t('analytics.low') }}</span>
      <span
        v-for="color in ['#e5e5e5', '#d4d4d4', '#a3a3a3', '#737373', '#404040', '#0a0a0a']"
        :key="color"
        class="h-3 w-4 rounded-sm border border-neutral-200"
        :style="{ backgroundColor: color }"
      ></span>
      <span>{{ t('analytics.high') }}</span>
    </div>
  </div>
</template>
