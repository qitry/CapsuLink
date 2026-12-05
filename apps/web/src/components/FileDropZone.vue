<script setup vapor lang="ts">
import { ref } from 'vue'
import { formatBytes } from '../lib/files'

const props = defineProps<{
  file: File | null
  maxBytes: number
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:file': [file: File | null]
}>()

const dragging = ref(false)

function selectFile(next: File | null) {
  if (props.disabled) {
    return
  }
  emit('update:file', next)
}

function onInput(event: Event) {
  const input = event.target as HTMLInputElement
  selectFile(input.files?.[0] ?? null)
}

function onDrop(event: DragEvent) {
  dragging.value = false
  selectFile(event.dataTransfer?.files?.[0] ?? null)
}

function clear() {
  selectFile(null)
}
</script>

<template>
  <div>
    <div
      v-if="!file"
      class="relative rounded-3xl border border-dashed border-stone-300 bg-stone-50/70 px-6 py-10 text-center transition"
      :class="dragging ? 'border-stone-500 bg-stone-100' : ''"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <label class="block cursor-pointer">
        <input type="file" class="sr-only" :disabled="disabled" @change="onInput" />
        <span
          class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-stone-600 shadow-sm"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            class="h-6 w-6"
            aria-hidden="true"
          >
            <path d="M12 16V4" />
            <path d="m7 9 5-5 5 5" />
            <path d="M5 16v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3" />
          </svg>
        </span>
        <span class="mt-4 block text-sm font-medium text-stone-700"
          >拖拽文件到这里，或点击选择文件</span
        >
        <span class="mt-1 block text-xs text-stone-400">
          支持任意文件，最大 {{ formatBytes(maxBytes) }}
        </span>
      </label>
    </div>

    <div
      v-else
      class="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-stone-200 bg-stone-50 px-5 py-4"
    >
      <div class="flex min-w-0 items-center gap-3">
        <span
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-stone-600 shadow-sm"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            class="h-5 w-5"
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <path d="M14 2v6h6" />
          </svg>
        </span>
        <div class="min-w-0">
          <p class="truncate text-sm font-medium text-stone-800">{{ file.name }}</p>
          <p class="text-xs text-stone-400">{{ formatBytes(file.size) }}</p>
        </div>
      </div>
      <button
        type="button"
        class="rounded-[999px] border border-stone-300 px-4 py-2 text-xs font-medium text-stone-600 transition hover:border-stone-400 hover:bg-white"
        @click="clear"
      >
        移除
      </button>
    </div>
  </div>
</template>
