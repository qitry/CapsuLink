<script setup vapor lang="ts">
import { onMounted } from 'vue'
import AdminDashboard from '../components/AdminDashboard.vue'
import LoginView from '../components/LoginView.vue'
import MigrationView from '../components/MigrationView.vue'
import { useAdminSession } from '../composables/useAdminSession'
import { useI18n } from '../composables/useI18n'

const { t } = useI18n()
const { config, authed, loading, error, init, signOut } = useAdminSession()

onMounted(() => {
  void init()
})
</script>

<template>
  <section class="grid gap-8">
    <p v-if="loading" class="text-sm text-neutral-500">{{ t('admin.loading') }}</p>

    <div v-else-if="error" class="grid max-w-md gap-3">
      <p
        class="rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-neutral-800"
      >
        {{ t('error.loadFailed') }}
      </p>
      <button
        type="button"
        class="inline-flex h-10 min-w-[6rem] items-center justify-center justify-self-start whitespace-nowrap rounded-md border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-500"
        @click="init(true)"
      >
        {{ t('admin.refresh') }}
      </button>
    </div>

    <LoginView v-else-if="config?.authRequired && !authed" />

    <div v-else-if="config && !config.databaseConfigured" class="grid max-w-md gap-3">
      <p
        class="rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-neutral-800"
      >
        {{ t('form.databaseUnavailable') }}
      </p>
      <button
        type="button"
        class="inline-flex h-10 min-w-[6rem] items-center justify-center justify-self-start whitespace-nowrap rounded-md border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-500"
        @click="init(true)"
      >
        {{ t('admin.refresh') }}
      </button>
    </div>

    <MigrationView
      v-else-if="config && config.databaseConfigured && !config.databaseMigrated"
      @done="init(true)"
      @unauthorized="signOut"
    />

    <AdminDashboard v-else-if="config" :config="config" @sign-out="signOut" />
  </section>
</template>
