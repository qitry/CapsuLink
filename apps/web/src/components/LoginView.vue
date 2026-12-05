<script setup vapor lang="ts">
import { ref } from 'vue'
import { useAdminSession } from '../composables/useAdminSession'
import { useI18n } from '../composables/useI18n'
import { ApiClientError } from '../lib/api'
import { messageForError } from '../lib/errors'

const { t } = useI18n()
const { signIn } = useAdminSession()

const token = ref('')
const loading = ref(false)
const error = ref<string | null>(null)

async function submit() {
  if (loading.value) {
    return
  }
  const value = token.value.trim()
  if (!value) {
    error.value = t('login.invalid')
    return
  }

  loading.value = true
  error.value = null
  try {
    await signIn(value)
    token.value = ''
  } catch (cause) {
    error.value =
      cause instanceof ApiClientError && cause.code === 'UNAUTHORIZED'
        ? t('login.invalid')
        : messageForError(cause, t)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="mx-auto grid w-full max-w-md gap-5 pt-6 sm:pt-12">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight text-neutral-950">
        {{ t('login.title') }}
      </h1>
      <p class="mt-2 text-sm leading-6 text-neutral-600">{{ t('login.body') }}</p>
    </div>

    <form class="grid gap-3" @submit.prevent="submit">
      <label for="capsulink-token" class="text-sm font-medium text-neutral-800">
        {{ t('login.label') }}
      </label>
      <input
        id="capsulink-token"
        v-model="token"
        type="password"
        autocomplete="current-password"
        autofocus
        :placeholder="t('login.placeholder')"
        :disabled="loading"
        class="h-11 w-full rounded-md border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-neutral-500 focus:bg-white disabled:opacity-60"
      />
      <p
        v-if="error"
        class="flex items-start gap-2 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm leading-6 text-neutral-800"
        role="alert"
      >
        <i class="hm-fail mt-0.5 text-base text-neutral-600" aria-hidden="true"></i>
        <span>{{ error }}</span>
      </p>
      <button
        type="submit"
        :disabled="loading"
        class="inline-flex h-11 min-w-[8rem] items-center justify-center justify-self-start whitespace-nowrap rounded-md bg-neutral-950 px-5 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {{ loading ? t('login.submitting') : t('login.submit') }}
      </button>
    </form>
  </section>
</template>
