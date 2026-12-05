<script setup vapor lang="ts">
import { computed, ref } from 'vue'

interface SelectOption {
  value: string
  label: string
}

const props = defineProps<{
  modelValue: string
  options: SelectOption[]
  ariaLabel?: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const open = ref(false)
const selectedLabel = computed(
  () => props.options.find((option) => option.value === props.modelValue)?.label ?? '',
)

function choose(value: string) {
  emit('update:modelValue', value)
  open.value = false
}
</script>

<template>
  <div class="relative">
    <button
      type="button"
      class="flex h-10 w-full items-center justify-between gap-2 whitespace-nowrap rounded-md border border-neutral-200 bg-white px-3 text-left text-sm text-neutral-900 outline-none transition hover:border-neutral-400 focus:border-neutral-500 disabled:opacity-60"
      :disabled="disabled"
      :aria-label="ariaLabel"
      aria-haspopup="listbox"
      :aria-expanded="open"
      @click="open = !open"
    >
      <span class="truncate">{{ selectedLabel }}</span>
      <i class="hm-arrow-down shrink-0 text-sm text-neutral-500" aria-hidden="true"></i>
    </button>

    <div v-if="open" class="fixed inset-0 z-10" @click="open = false"></div>
    <div
      v-if="open"
      class="absolute left-0 right-0 z-20 mt-1 max-h-64 overflow-y-auto rounded-md border border-neutral-200 bg-white p-1 shadow-lg"
      role="listbox"
    >
      <button
        v-for="option in options"
        :key="option.value"
        type="button"
        role="option"
        class="flex h-9 w-full items-center truncate whitespace-nowrap rounded px-2 text-left text-sm transition"
        :class="
          option.value === modelValue
            ? 'bg-neutral-950 text-white'
            : 'text-neutral-800 hover:bg-neutral-100'
        "
        :aria-selected="option.value === modelValue"
        @click="choose(option.value)"
      >
        {{ option.label }}
      </button>
    </div>
  </div>
</template>
