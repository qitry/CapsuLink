import { onScopeDispose, ref } from 'vue'

export type ToastType = 'success' | 'error'

export interface ToastMessage {
  id: number
  type: ToastType
  message: string
}

export function useToast() {
  const toasts = ref<ToastMessage[]>([])
  const timers = new Map<number, ReturnType<typeof setTimeout>>()
  let nextId = 1

  function dismiss(id: number) {
    const timer = timers.get(id)
    if (timer) {
      clearTimeout(timer)
      timers.delete(id)
    }
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  function push(type: ToastType, message: string, duration = 4200) {
    const id = nextId
    nextId += 1
    toasts.value = [...toasts.value, { id, type, message }]
    timers.set(
      id,
      setTimeout(() => {
        dismiss(id)
      }, duration),
    )
  }

  function clear() {
    for (const timer of timers.values()) {
      clearTimeout(timer)
    }
    timers.clear()
    toasts.value = []
  }

  onScopeDispose(clear)

  return { toasts, push, dismiss, clear }
}
