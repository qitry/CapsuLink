<script setup vapor lang="ts">
import { computed } from 'vue'
import { COPY } from '../lib/copy'

const props = withDefaults(
  defineProps<{
    loading?: boolean
    disabled?: boolean
  }>(),
  {
    loading: false,
    disabled: false,
  },
)

const emit = defineEmits<{
  'capsushare:create': []
}>()

const isDisabled = computed(() => props.loading || props.disabled)

function handleClick() {
  if (isDisabled.value) {
    return
  }
  emit('capsushare:create')
}
</script>

<template>
  <div class="inline-flex flex-col items-start gap-2">
    <button
      type="button"
      class="inline-flex min-w-[10rem] items-center justify-center rounded-[999px] bg-stone-900 px-7 py-3 text-sm font-semibold text-stone-50 shadow-sm transition hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 disabled:cursor-not-allowed disabled:opacity-60"
      :disabled="isDisabled"
      :aria-busy="loading"
      :title="COPY.shareHint"
      @click="handleClick"
    >
      {{ loading ? COPY.sharing : COPY.share }}
    </button>
    <span class="text-xs text-stone-500">{{ COPY.shareSubtext }}</span>
  </div>
</template>
