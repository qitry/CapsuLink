<script setup vapor lang="ts">
import type { ToastMessage } from '../composables/useToast'
import { useI18n } from '../composables/useI18n'

defineProps<{
  toasts: ToastMessage[]
}>()

const emit = defineEmits<{
  dismiss: [id: number]
}>()

const { t } = useI18n()
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 sm:items-end sm:px-6"
    aria-live="polite"
    aria-atomic="false"
  >
    <div
      v-for="toast in toasts"
      :key="toast.id"
      class="toast-enter pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-neutral-900 shadow-lg"
      role="status"
    >
      <i
        :class="toast.type === 'success' ? 'hm-confirm' : 'hm-fail'"
        class="mt-0.5 text-base text-neutral-700"
        aria-hidden="true"
      ></i>
      <p class="min-w-0 flex-1 text-sm leading-6">{{ toast.message }}</p>
      <button
        type="button"
        class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
        :aria-label="t('toast.close')"
        @click="emit('dismiss', toast.id)"
      >
        <i class="hm-close text-sm" aria-hidden="true"></i>
      </button>
    </div>
  </div>
</template>
