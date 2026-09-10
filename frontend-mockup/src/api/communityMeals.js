import { apiFetch } from '../lib/api'

export function listCommunityMeals() {
  return apiFetch('/community-meals/')
}

export function createCommunityMeal(meal, token) {
  return apiFetch('/community-meals/', { method: 'POST', body: meal, token })
}

export function reserveCommunityMeal(mealId, token) {
  return apiFetch('/community-orders/', { method: 'POST', body: { meal_id: mealId }, token })
}

export function deleteCommunityMeal(mealId, token) {
  return apiFetch(`/community-meals/${mealId}`, { method: 'DELETE', token })
}

export function listReceivedCommunityOrders(token) {
  return apiFetch('/community-orders/recus', { token })
}

export function setCommunityOrderStatut(orderId, statut, token) {
  return apiFetch(`/community-orders/${orderId}/statut`, { method: 'POST', body: { statut }, token })
}
