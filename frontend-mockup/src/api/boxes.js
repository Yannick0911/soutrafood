import { apiFetch } from '../lib/api'

export function listBoxes() {
  return apiFetch('/boxes/')
}

export function reserveBox(boxId, token) {
  return apiFetch('/orders/', { method: 'POST', body: { box_id: boxId }, token })
}

export function createBox(box, token) {
  return apiFetch('/boxes/', { method: 'POST', body: box, token })
}

export function updateBox(boxId, updates, token) {
  return apiFetch(`/boxes/${boxId}`, { method: 'PUT', body: updates, token })
}

export function deleteBox(boxId, token) {
  return apiFetch(`/boxes/${boxId}`, { method: 'DELETE', token })
}
