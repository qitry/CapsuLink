<script setup vapor lang="ts">
import type { AccessRecord } from '@capsulink/shared'
import { useI18n } from '../composables/useI18n'
import { countryName } from '../lib/countries'
import { formatDateTime } from '../lib/format'

defineProps<{
  recent: AccessRecord[]
}>()

const { t, locale } = useI18n()

function dateLabel(value: string): string {
  return formatDateTime(value, locale.value)
}

function locationLabel(access: AccessRecord): string {
  const parts = [countryName(access.country), access.region, access.city].filter(Boolean)
  return parts.length > 0 ? parts.join(' · ') : t('analytics.unknown')
}

function referrerLabel(value: string | null): string {
  if (!value || value === 'direct') {
    return t('analytics.direct')
  }
  return value
}

function browserLabel(access: AccessRecord): string {
  const name = access.browser || t('analytics.unknown')
  return access.browserVersion ? `${name} ${access.browserVersion}` : name
}

function osLabel(access: AccessRecord): string {
  const name = access.os || t('analytics.unknown')
  return access.osVersion ? `${name} ${access.osVersion}` : name
}

function deviceLabel(value: string | null): string {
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

function asnLabel(access: AccessRecord): string {
  if (access.asn === null && !access.asOrganization) {
    return '—'
  }
  const asn = access.asn === null ? '' : `AS${access.asn}`
  return [asn, access.asOrganization].filter(Boolean).join(' · ')
}

function coordinateLabel(access: AccessRecord): string {
  if (access.latitude === null || access.longitude === null) {
    return '—'
  }
  return `${access.latitude.toFixed(2)}, ${access.longitude.toFixed(2)}`
}
</script>

<template>
  <div class="overflow-x-auto">
    <table class="w-full min-w-[1080px] border-collapse text-left text-xs">
      <thead>
        <tr class="border-b border-neutral-200 text-neutral-500">
          <th class="whitespace-nowrap px-2 py-2 font-medium">{{ t('analytics.time') }}</th>
          <th class="whitespace-nowrap px-2 py-2 font-medium">{{ t('analytics.code') }}</th>
          <th class="whitespace-nowrap px-2 py-2 font-medium">{{ t('analytics.location') }}</th>
          <th class="whitespace-nowrap px-2 py-2 font-medium">{{ t('analytics.continent') }}</th>
          <th class="whitespace-nowrap px-2 py-2 font-medium">{{ t('analytics.timezone') }}</th>
          <th class="whitespace-nowrap px-2 py-2 font-medium">{{ t('analytics.colo') }}</th>
          <th class="whitespace-nowrap px-2 py-2 font-medium">{{ t('analytics.asn') }}</th>
          <th class="whitespace-nowrap px-2 py-2 font-medium">{{ t('analytics.source') }}</th>
          <th class="whitespace-nowrap px-2 py-2 font-medium">{{ t('analytics.browser') }}</th>
          <th class="whitespace-nowrap px-2 py-2 font-medium">{{ t('analytics.os') }}</th>
          <th class="whitespace-nowrap px-2 py-2 font-medium">{{ t('analytics.device') }}</th>
          <th class="whitespace-nowrap px-2 py-2 font-medium">{{ t('analytics.path') }}</th>
          <th class="whitespace-nowrap px-2 py-2 font-medium">
            {{ t('analytics.coordinates') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="access in recent"
          :key="access.id"
          class="border-b border-neutral-100 align-top text-neutral-700 transition-colors hover:bg-neutral-50"
        >
          <td class="whitespace-nowrap px-2 py-2">{{ dateLabel(access.accessedAt) }}</td>
          <td class="whitespace-nowrap px-2 py-2 font-mono text-neutral-950">
            {{ access.code }}
          </td>
          <td class="max-w-[260px] truncate px-2 py-2" :title="locationLabel(access)">
            {{ locationLabel(access) }}
          </td>
          <td class="whitespace-nowrap px-2 py-2">
            {{ access.continent || t('analytics.unknown') }}
          </td>
          <td class="whitespace-nowrap px-2 py-2">
            {{ access.timezone || t('analytics.unknown') }}
          </td>
          <td class="whitespace-nowrap px-2 py-2">
            {{ access.colo || t('analytics.unknown') }}
          </td>
          <td class="max-w-[180px] truncate px-2 py-2" :title="asnLabel(access)">
            {{ asnLabel(access) }}
          </td>
          <td class="whitespace-nowrap px-2 py-2" :title="access.referrer ?? ''">
            {{ referrerLabel(access.referrerHost) }}
          </td>
          <td class="whitespace-nowrap px-2 py-2">{{ browserLabel(access) }}</td>
          <td class="whitespace-nowrap px-2 py-2">{{ osLabel(access) }}</td>
          <td class="whitespace-nowrap px-2 py-2">{{ deviceLabel(access.deviceType) }}</td>
          <td class="max-w-[180px] truncate px-2 py-2" :title="access.path ?? ''">
            {{ access.path || '—' }}
          </td>
          <td class="whitespace-nowrap px-2 py-2">{{ coordinateLabel(access) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
