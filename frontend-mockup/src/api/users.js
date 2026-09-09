import { apiFetch } from '../lib/api'

export function getMe(token) {
  return apiFetch('/users/me', { token })
}
