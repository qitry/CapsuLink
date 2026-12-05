<script setup vapor lang="ts">
import { onMounted, onUnmounted } from 'vue'
import type { Link, PublicConfig } from '@capsulink/shared'
import CapsuShareForm from './CapsuShareForm.vue'
import { useI18n } from '../composables/useI18n'

defineProps<{
  config: PublicConfig
}>()

const emit = defineEmits<{
  close: []
  created: [link: Link, copied: boolean]
  error: [message: string]
  unauthorized: []
}>()

const { t } = useI18n()
let previousOverflow = ''

function close() {
  emit('close')
}

function handleCreated(link: Link, copied: boolean) {
  emit('created', link, copied)
}

function handleError(message: string) {
  emit('error', message)
}

function handleUnauthorized() {
  emit('unauthorized')
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    close()
  }
}

onMounted(() => {
  previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  document.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  document.body.style.overflow = previousOverflow
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div
    class="fixed inset-0 z-40 flex items-start justify-center overflow-x-hidden overflow-y-auto bg-black/40 p-4 sm:items-center sm:p-8"
    @click.self="close"
  >
    <div
      class="relative z-10 mt-6 w-full min-w-0 max-w-xl rounded-lg border border-neutral-200 bg-white p-5 shadow-xl sm:mt-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-link-title"
    >
      <div class="mb-5 flex min-w-0 items-center justify-between gap-3">
        <h2
          id="create-link-title"
          class="min-w-0 text-lg font-semibold tracking-tight text-neutral-950"
        >
          {{ t('admin.newLink') }}
        </h2>
        <button
          type="button"
          class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-950"
          :aria-label="t('admin.close')"
          @click="close"
        >
          <i class="hm-close text-sm" aria-hidden="true"></i>
        </button>
      </div>

      <CapsuShareForm
        :config="config"
        @created="handleCreated"
        @error="handleError"
        @unauthorized="handleUnauthorized"
      />
    </div>
  </div>
</template>
