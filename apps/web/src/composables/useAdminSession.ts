import { computed, ref } from 'vue'
import type { PublicConfig } from '@capsulink/shared'
import { adminLogin, getConfig } from '../lib/api'
import { getAdminToken, setAdminToken } from '../lib/auth'

const config = ref<PublicConfig | null>(null)
const token = ref<string | null>(getAdminToken())
const authed = ref(false)
const loading = ref(true)
const error = ref(false)
let initialized = false

export function useAdminSession() {
  const authRequired = computed(() => config.value?.authRequired ?? false)

  async function init(force = false) {
    if (initialized && !force) {
      return
    }
    initialized = true
    loading.value = true
    error.value = false

    try {
      const nextConfig = await getConfig()
      config.value = nextConfig

      if (!nextConfig.authRequired) {
        authed.value = true
        return
      }

      const stored = token.value
      if (!stored) {
        authed.value = false
        return
      }

      try {
        await adminLogin(stored)
        authed.value = true
      } catch {
        setAdminToken(null)
        token.value = null
        authed.value = false
      }
    } catch {
      error.value = true
      authed.value = false
    } finally {
      loading.value = false
    }
  }

  async function signIn(value: string) {
    await adminLogin(value)
    token.value = value
    setAdminToken(value)
    authed.value = true
    error.value = false
  }

  function signOut() {
    token.value = null
    setAdminToken(null)
    authed.value = false
  }

  return {
    config,
    token,
    authed,
    loading,
    error,
    authRequired,
    init,
    signIn,
    signOut,
  }
}
