import { apiFetch } from '../lib/api'

export function listMyOrders(token) {
  return apiFetch('/orders/me', { token })
}

export function listMyStoreOrders(token) {
  return apiFetch('/stores/me/orders/', { token })
}

export function rateOrder(orderId, note, token) {
  return apiFetch(`/orders/${orderId}/rate`, { method: 'POST', body: { note }, token })
}
