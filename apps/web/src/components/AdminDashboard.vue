<script setup vapor lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { AdminLink, AnalyticsResponse, Link, PublicConfig } from '@capsulink/shared'
import CreateLinkDialog from './CreateLinkDialog.vue'
import ResultCard from './ResultCard.vue'
import LinkTable from './LinkTable.vue'
import AnalyticsPanel from './AnalyticsPanel.vue'
import ToastStack from './ToastStack.vue'
import { useI18n } from '../composables/useI18n'
import { useToast } from '../composables/useToast'
import { ApiClientError, deleteAdminLink, getAdminLinks, getAnalytics } from '../lib/api'
import { copyText } from '../lib/clipboard'

defineProps<{
  config: PublicConfig
}>()

const emit = defineEmits<{
  signOut: []
}>()

const { t } = useI18n()
const { toasts, push, dismiss } = useToast()

const createOpen = ref(false)
const result = ref<Link | null>(null)
const links = ref<AdminLink[]>([])
const filterLinks = ref<AdminLink[]>([])
const total = ref(0)
const limit = 20
const offset = ref(0)
const searchInput = ref('')
const search = ref('')
const linksLoading = ref(false)
const linksError = ref<string | null>(null)
const pendingDelete = ref<string | null>(null)

const analytics = ref<AnalyticsResponse | null>(null)
const analyticsLoading = ref(false)
const analyticsError = ref<string | null>(null)
const days = ref(30)
const selectedCode = ref('')

const pages = computed(() => Math.max(1, Math.ceil(total.value / limit)))
const page = computed(() => Math.floor(offset.value / limit) + 1)

function isUnauthorized(cause: unknown): boolean {
  return cause instanceof ApiClientError && cause.code === 'UNAUTHORIZED'
}

async function loadLinks() {
  linksLoading.value = true
  linksError.value = null
  try {
    const data = await getAdminLinks({
      limit,
      offset: offset.value,
      ...(search.value ? { query: search.value } : {}),
    })
    links.value = data.links
    total.value = data.total
  } catch (cause) {
    if (isUnauthorized(cause)) {
      emit('signOut')
      return
    }
    linksError.value = t('error.loadFailed')
  } finally {
    linksLoading.value = false
  }
}

async function loadFilterLinks() {
  try {
    const data = await getAdminLinks({ limit: 100, offset: 0 })
    filterLinks.value = data.links
  } catch (cause) {
    if (isUnauthorized(cause)) {
      emit('signOut')
    }
  }
}

async function loadAnalytics() {
  analyticsLoading.value = true
  analyticsError.value = null
  try {
    analytics.value = await getAnalytics({
      days: days.value,
      ...(selectedCode.value ? { code: selectedCode.value } : {}),
    })
  } catch (cause) {
    if (isUnauthorized(cause)) {
      emit('signOut')
      return
    }
    analyticsError.value = t('error.loadFailed')
  } finally {
    analyticsLoading.value = false
  }
}

function refreshAll() {
  void Promise.all([loadLinks(), loadFilterLinks(), loadAnalytics()])
}

function handleCreated(link: Link, copied: boolean) {
  createOpen.value = false
  result.value = link
  offset.value = 0
  push('success', copied ? t('toast.success') : t('toast.successManual'))
  refreshAll()
}

function handleFormError(message: string) {
  push('error', message)
}

function handleNotify(type: 'success' | 'error', message: string) {
  push(type, message)
}

async function copyLink(link: AdminLink) {
  const copied = await copyText(link.shortUrl)
  push(copied ? 'success' : 'error', copied ? t('toast.copied') : t('toast.copyFailed'))
}

async function deleteLink(link: AdminLink) {
  if (pendingDelete.value !== link.code) {
    pendingDelete.value = link.code
    return
  }

  pendingDelete.value = null
  try {
    await deleteAdminLink(link.code)
    if (result.value?.code === link.code) {
      result.value = null
    }
    if (selectedCode.value === link.code) {
      selectedCode.value = ''
    }
    push('success', t('admin.deleteSuccess'))
    await Promise.all([loadLinks(), loadFilterLinks(), loadAnalytics()])
  } catch (cause) {
    if (isUnauthorized(cause)) {
      emit('signOut')
      return
    }
    push('error', t('admin.deleteFailed'))
  }
}

function cancelDelete() {
  pendingDelete.value = null
}

function searchLinks() {
  offset.value = 0
  search.value = searchInput.value.trim()
  void loadLinks()
}

function previousPage() {
  if (offset.value === 0) {
    return
  }
  offset.value = Math.max(0, offset.value - limit)
  void loadLinks()
}

function nextPage() {
  if (offset.value + limit >= total.value) {
    return
  }
  offset.value += limit
  void loadLinks()
}

function changeDays(value: number) {
  days.value = value
  void loadAnalytics()
}

function changeCode(value: string) {
  selectedCode.value = value
  void loadAnalytics()
}

onMounted(refreshAll)
</script>

<template>
  <div class="grid gap-10">
    <div :class="{ invisible: createOpen }" class="grid gap-10">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight text-neutral-950">
          {{ t('admin.title') }}
        </h1>
        <p class="mt-2 max-w-xl text-sm leading-6 text-neutral-600">
          {{ t('app.description') }}
        </p>
      </div>

      <ResultCard v-if="result" :link="result" @notify="handleNotify" />

      <section class="grid gap-4 border-t border-neutral-200 pt-8">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-baseline gap-3">
            <h2 class="text-lg font-semibold tracking-tight text-neutral-950">
              {{ t('admin.links') }}
            </h2>
            <span class="text-xs text-neutral-500">{{ t('admin.total', { total }) }}</span>
          </div>
          <button
            type="button"
            class="inline-flex h-10 min-w-[7rem] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-neutral-950 px-4 text-xs font-semibold text-white transition hover:bg-neutral-800"
            @click="createOpen = true"
          >
            <i class="hm-add text-sm" aria-hidden="true"></i>
            {{ t('admin.newLink') }}
          </button>
        </div>

        <div class="flex flex-wrap gap-2">
          <input
            v-model="searchInput"
            type="search"
            autocomplete="off"
            :placeholder="t('admin.searchPlaceholder')"
            class="h-10 w-full min-w-0 rounded-md border border-neutral-200 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-neutral-500 sm:w-80"
            @keydown.enter.prevent="searchLinks"
          />
          <button
            type="button"
            class="inline-flex h-10 min-w-[5rem] items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-500"
            @click="searchLinks"
          >
            <i class="hm-search text-sm" aria-hidden="true"></i>
            {{ t('admin.search') }}
          </button>
          <button
            type="button"
            class="inline-flex h-10 min-w-[5rem] items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-500"
            @click="refreshAll"
          >
            <i class="hm-refresh text-sm" aria-hidden="true"></i>
            {{ t('admin.refresh') }}
          </button>
        </div>

        <p
          v-if="linksError"
          class="rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-neutral-800"
        >
          {{ linksError }}
        </p>
        <p v-else-if="linksLoading" class="text-sm text-neutral-500">
          {{ t('admin.loading') }}
        </p>
        <p v-else-if="links.length === 0" class="text-sm text-neutral-500">
          {{ t('admin.empty') }}
        </p>
        <LinkTable
          v-else
          :links="links"
          :pending-delete="pendingDelete"
          @copy="copyLink"
          @delete="deleteLink"
          @cancel-delete="cancelDelete"
        />

        <div v-if="total > limit" class="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            class="inline-flex h-9 min-w-[5rem] items-center justify-center whitespace-nowrap rounded-md border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-500 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="offset === 0"
            @click="previousPage"
          >
            {{ t('admin.previous') }}
          </button>
          <span class="text-xs text-neutral-500">{{ t('admin.page', { page, pages }) }}</span>
          <button
            type="button"
            class="inline-flex h-9 min-w-[5rem] items-center justify-center whitespace-nowrap rounded-md border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-500 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="offset + limit >= total"
            @click="nextPage"
          >
            {{ t('admin.next') }}
          </button>
        </div>
      </section>

      <AnalyticsPanel
        :analytics="analytics"
        :loading="analyticsLoading"
        :error="analyticsError"
        :links="filterLinks"
        :days="days"
        :selected-code="selectedCode"
        @update:days="changeDays"
        @update:selected-code="changeCode"
        @refresh="loadAnalytics"
      />
    </div>

    <CreateLinkDialog
      v-if="createOpen"
      :config="config"
      @close="createOpen = false"
      @created="handleCreated"
      @error="handleFormError"
      @unauthorized="emit('signOut')"
    />

    <ToastStack :toasts="toasts" @dismiss="dismiss" />
  </div>
</template>
