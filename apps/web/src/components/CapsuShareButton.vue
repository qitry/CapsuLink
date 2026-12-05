<script setup vapor lang="ts">
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n'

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

const { t } = useI18n()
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
      class="inline-flex h-11 min-w-[10rem] items-center justify-center whitespace-nowrap rounded-md bg-neutral-950 px-6 text-sm font-semibold text-white transition hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 disabled:cursor-not-allowed disabled:opacity-50"
      :disabled="isDisabled"
      :aria-busy="loading"
      :title="t('form.shareHint')"
      @click="handleClick"
    >
      {{ loading ? t('form.sharing') : t('form.share') }}
    </button>
    <span class="text-xs text-neutral-500">{{ t('form.shareSubtext') }}</span>
  </div>
</template>
