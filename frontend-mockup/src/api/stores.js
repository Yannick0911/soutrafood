import { apiFetch } from '../lib/api'

export function listStores() {
  return apiFetch('/stores/')
}
