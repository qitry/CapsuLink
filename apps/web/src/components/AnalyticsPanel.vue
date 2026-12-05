<script setup vapor lang="ts">
import { computed } from 'vue'
import type { AdminLink, AnalyticsResponse } from '@capsulink/shared'
import BarList from './BarList.vue'
import DropdownSelect from './DropdownSelect.vue'
import VisitsTable from './VisitsTable.vue'
import WorldMap from './WorldMap.vue'
import { useI18n } from '../composables/useI18n'
import type { BarItem } from '../lib/bar'
import { countryName } from '../lib/countries'
import { formatDateTimeCompact, formatNumber } from '../lib/format'

const props = defineProps<{
  analytics: AnalyticsResponse | null
  loading: boolean
  error: string | null
  links: AdminLink[]
  days: number
  selectedCode: string
}>()

const emit = defineEmits<{
  'update:days': [days: number]
  'update:selectedCode': [code: string]
  refresh: []
}>()

const { t, locale } = useI18n()
const dayOptions = [7, 30, 90]

function dayLabel(days: number): string {
  if (days === 7) {
    return t('analytics.days7')
  }
  if (days === 90) {
    return t('analytics.days90')
  }
  return t('analytics.days30')
}

function formatCount(value: number): string {
  return formatNumber(value, locale.value)
}

function deviceLabel(value: string): string {
  switch (value) {
    case 'desktop':
      return t('analytics.deviceDesktop')
    case 'mobile':
      return t('analytics.deviceMobile')
    case 'tablet':
      return t('analytics.deviceTablet')
    case 'bot':
      return t('analytics.deviceBot')
    default:
      return t('analytics.deviceUnknown')
  }
}

const linkOptions = computed(() => [
  { value: '', label: t('analytics.allLinks') },
  ...props.links.map((link) => ({
    value: link.code,
    label: `${link.code} · ${link.title || link.targetUrl}`,
  })),
])

const summaryStats = computed(() => {
  const summary = props.analytics?.summary
  if (!summary) {
    return []
  }
  return [
    { label: t('analytics.totalLinks'), value: formatCount(summary.totalLinks) },
    { label: t('analytics.totalVisits'), value: formatCount(summary.totalVisits) },
    { label: t('analytics.visitsInRange'), value: formatCount(summary.visitsInRange) },
    { label: t('analytics.uniqueVisitors'), value: formatCount(summary.uniqueVisitors) },
    { label: t('analytics.todayVisits'), value: formatCount(summary.todayVisits) },
    {
      label: t('analytics.lastVisit'),
      value: summary.lastVisitAt ? formatDateTimeCompact(summary.lastVisitAt, locale.value) : '—',
    },
  ]
})

const countryItems = computed<BarItem[]>(() =>
  (props.analytics?.byCountry ?? []).slice(0, 12).map((item) => ({
    label: countryName(item.country) || t('analytics.unknown'),
    value: item.visits,
  })),
)

const regionItems = computed<BarItem[]>(() =>
  (props.analytics?.byRegion ?? []).slice(0, 12).map((item) => ({
    label: item.region || t('analytics.unknown'),
    value: item.visits,
    hint: countryName(item.country) || t('analytics.unknown'),
  })),
)

const cityItems = computed<BarItem[]>(() =>
  (props.analytics?.byCity ?? []).slice(0, 12).map((item) => ({
    label: item.city || t('analytics.unknown'),
    value: item.visits,
    hint: [item.region, countryName(item.country) || t('analytics.unknown')]
      .filter(Boolean)
      .join(' · '),
  })),
)

const referrerItems = computed<BarItem[]>(() =>
  (props.analytics?.byReferrer ?? []).slice(0, 12).map((item) => ({
    label: item.referrer === 'direct' ? t('analytics.direct') : item.referrer,
    value: item.visits,
  })),
)

const browserItems = computed<BarItem[]>(() =>
  (props.analytics?.byBrowser ?? []).slice(0, 12).map((item) => ({
    label: item.browser === 'Unknown' ? t('analytics.unknown') : item.browser,
    value: item.visits,
  })),
)

const osItems = computed<BarItem[]>(() =>
  (props.analytics?.byOs ?? []).slice(0, 12).map((item) => ({
    label: item.os === 'Unknown' ? t('analytics.unknown') : item.os,
    value: item.visits,
  })),
)

const deviceItems = computed<BarItem[]>(() =>
  (props.analytics?.byDevice ?? []).slice(0, 12).map((item) => ({
    label: deviceLabel(item.device),
    value: item.visits,
  })),
)

const linkItems = computed<BarItem[]>(() =>
  (props.analytics?.byLink ?? []).slice(0, 12).map((item) => ({
    label: `${item.code} · ${item.title}`,
    value: item.visits,
  })),
)

const dayMax = computed(() =>
  Math.max(1, ...(props.analytics?.byDay.map((item) => item.visits) ?? [0])),
)
const hourMax = computed(() =>
  Math.max(1, ...(props.analytics?.byHour.map((item) => item.visits) ?? [0])),
)

function dayHeight(visits: number): string {
  if (visits === 0) {
    return '0%'
  }
  return `${Math.max(2, Math.round((visits / dayMax.value) * 100))}%`
}

function hourHeight(visits: number): string {
  if (visits === 0) {
    return '0%'
  }
  return `${Math.max(2, Math.round((visits / hourMax.value) * 100))}%`
}

const dayFirst = computed(() => props.analytics?.byDay[0]?.date.slice(5) ?? '')
const dayLast = computed(() => props.analytics?.byDay.at(-1)?.date.slice(5) ?? '')
const hasData = computed(() => (props.analytics?.summary.visitsInRange ?? 0) > 0)
</script>

<template>
  <section class="relative z-0 grid gap-6 border-t border-neutral-200 pt-8">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <h2 class="text-lg font-semibold tracking-tight text-neutral-950">
        {{ t('analytics.title') }}
      </h2>
      <div class="flex flex-wrap items-center gap-2">
        <div class="inline-flex rounded-md border border-neutral-200 bg-white p-0.5">
          <button
            v-for="option in dayOptions"
            :key="option"
            type="button"
            class="h-9 min-w-[4rem] whitespace-nowrap rounded px-2 text-xs font-medium transition"
            :class="
              days === option
                ? 'bg-neutral-950 text-white'
                : 'text-neutral-600 hover:text-neutral-950'
            "
            @click="emit('update:days', option)"
          >
            {{ dayLabel(option) }}
          </button>
        </div>
        <div class="w-full sm:w-64">
          <DropdownSelect
            :model-value="selectedCode"
            :options="linkOptions"
            :ariaLabel="t('analytics.linkFilter')"
            @update:model-value="emit('update:selectedCode', $event)"
          />
        </div>
        <button
          type="button"
          class="inline-flex h-10 min-w-[6.5rem] items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-500"
          @click="emit('refresh')"
        >
          <i class="hm-refresh text-sm" aria-hidden="true"></i>
          {{ t('analytics.refresh') }}
        </button>
      </div>
    </div>

    <p
      v-if="error"
      class="rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-neutral-800"
    >
      {{ error }}
    </p>
    <p v-else-if="loading" class="text-sm text-neutral-500">{{ t('admin.loading') }}</p>

    <template v-else-if="analytics">
      <div class="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
        <div
          v-for="stat in summaryStats"
          :key="stat.label"
          class="border-t border-neutral-200 pt-3"
        >
          <p class="text-xs text-neutral-500">{{ stat.label }}</p>
          <p
            class="mt-1 truncate text-xl font-semibold tabular-nums tracking-tight text-neutral-950"
          >
            {{ stat.value }}
          </p>
        </div>
      </div>

      <p v-if="!hasData" class="text-sm text-neutral-500">{{ t('analytics.noData') }}</p>

      <div class="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div class="grid gap-3">
          <h3 class="text-sm font-semibold text-neutral-800">{{ t('analytics.map') }}</h3>
          <WorldMap :data="analytics.byCountry" />
        </div>
        <div class="grid gap-5">
          <div class="grid gap-3">
            <h3 class="text-sm font-semibold text-neutral-800">{{ t('analytics.regions') }}</h3>
            <BarList :items="regionItems" />
          </div>
          <div class="grid gap-3">
            <h3 class="text-sm font-semibold text-neutral-800">{{ t('analytics.countries') }}</h3>
            <BarList :items="countryItems" />
          </div>
        </div>
      </div>

      <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div class="grid gap-3">
          <h3 class="text-sm font-semibold text-neutral-800">{{ t('analytics.cities') }}</h3>
          <BarList :items="cityItems" />
        </div>
        <div class="grid gap-3">
          <h3 class="text-sm font-semibold text-neutral-800">{{ t('analytics.sources') }}</h3>
          <BarList :items="referrerItems" />
        </div>
        <div class="grid gap-3">
          <h3 class="text-sm font-semibold text-neutral-800">{{ t('analytics.browsers') }}</h3>
          <BarList :items="browserItems" />
        </div>
        <div class="grid gap-3">
          <h3 class="text-sm font-semibold text-neutral-800">
            {{ t('analytics.operatingSystems') }}
          </h3>
          <BarList :items="osItems" />
        </div>
        <div class="grid gap-3">
          <h3 class="text-sm font-semibold text-neutral-800">{{ t('analytics.devices') }}</h3>
          <BarList :items="deviceItems" />
        </div>
        <div class="grid gap-3">
          <h3 class="text-sm font-semibold text-neutral-800">{{ t('analytics.byLink') }}</h3>
          <BarList :items="linkItems" />
        </div>
      </div>

      <div class="grid gap-6 lg:grid-cols-2">
        <div class="grid gap-2">
          <h3 class="text-sm font-semibold text-neutral-800">{{ t('analytics.byDay') }}</h3>
          <div class="flex h-32 items-end gap-[2px] border-b border-neutral-200">
            <div
              v-for="item in analytics.byDay"
              :key="item.date"
              class="min-w-0 flex-1 bg-neutral-900"
              :style="{ height: dayHeight(item.visits) }"
              :title="`${item.date}: ${item.visits}`"
            ></div>
          </div>
          <div class="flex justify-between text-xs text-neutral-500">
            <span>{{ dayFirst }}</span>
            <span>{{ dayLast }}</span>
          </div>
        </div>

        <div class="grid gap-2">
          <h3 class="text-sm font-semibold text-neutral-800">{{ t('analytics.byHour') }}</h3>
          <div class="flex h-32 items-end gap-[2px] border-b border-neutral-200">
            <div
              v-for="item in analytics.byHour"
              :key="item.hour"
              class="min-w-0 flex-1 bg-neutral-900"
              :style="{ height: hourHeight(item.visits) }"
              :title="`${item.hour}:00 · ${item.visits}`"
            ></div>
          </div>
          <div class="flex justify-between text-xs text-neutral-500">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>23:00</span>
          </div>
        </div>
      </div>

      <div class="grid gap-3">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h3 class="text-sm font-semibold text-neutral-800">{{ t('analytics.recent') }}</h3>
          <span class="text-xs text-neutral-500">{{ t('analytics.scrollHint') }}</span>
        </div>
        <VisitsTable v-if="analytics.recent.length > 0" :recent="analytics.recent" />
        <p v-else class="text-sm text-neutral-500">{{ t('analytics.noData') }}</p>
      </div>
    </template>
  </section>
</template>
