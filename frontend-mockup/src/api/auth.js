import { apiFetch } from '../lib/api'

export function login(telephone, mot_de_passe) {
  return apiFetch('/login/', { method: 'POST', body: { telephone, mot_de_passe } })
}

export function registerUser(nom_complet, telephone, mot_de_passe) {
  return apiFetch('/users/', { method: 'POST', body: { nom_complet, telephone, mot_de_passe } })
}

export function storeLogin(telephone_gerant, mot_de_passe) {
  return apiFetch('/stores/login/', { method: 'POST', body: { telephone_gerant, mot_de_passe } })
}

export function logout(token) {
  return apiFetch('/logout/', { method: 'POST', token })
}
