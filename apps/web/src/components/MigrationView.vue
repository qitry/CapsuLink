<script setup vapor lang="ts">
import { ref } from 'vue'
import { useI18n } from '../composables/useI18n'
import { ApiClientError, migrateDatabase } from '../lib/api'
import { messageForError } from '../lib/errors'

const emit = defineEmits<{
  done: []
  unauthorized: []
}>()

const { t } = useI18n()
const loading = ref(false)
const error = ref<string | null>(null)

async function migrate() {
  if (loading.value) {
    return
  }

  loading.value = true
  error.value = null
  try {
    await migrateDatabase()
    emit('done')
  } catch (cause) {
    if (cause instanceof ApiClientError && cause.code === 'UNAUTHORIZED') {
      emit('unauthorized')
      return
    }
    error.value =
      cause instanceof ApiClientError ? messageForError(cause, t) : t('migration.failed')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="mx-auto grid w-full max-w-md gap-5 pt-6 sm:pt-12">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight text-neutral-950">
        {{ t('migration.title') }}
      </h1>
      <p class="mt-2 text-sm leading-6 text-neutral-600">{{ t('migration.body') }}</p>
      <p class="mt-1 text-xs leading-5 text-neutral-500">{{ t('migration.hint') }}</p>
    </div>

    <p
      v-if="error"
      class="flex items-start gap-2 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm leading-6 text-neutral-800"
      role="alert"
    >
      <i class="hm-fail mt-0.5 text-base text-neutral-600" aria-hidden="true"></i>
      <span>{{ error }}</span>
    </p>

    <button
      type="button"
      :disabled="loading"
      class="inline-flex h-11 min-w-[9rem] items-center justify-center gap-1.5 justify-self-start whitespace-nowrap rounded-md bg-neutral-950 px-5 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
      @click="migrate"
    >
      <i class="hm-refresh text-sm" aria-hidden="true"></i>
      {{ loading ? t('migration.running') : t('migration.button') }}
    </button>
  </section>
</template>
