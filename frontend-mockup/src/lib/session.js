const KEYS = {
  userToken: 'soutrafood_token',
  userName: 'soutrafood_user_nom',
  storeToken: 'soutrafood_store_token',
  storeId: 'soutrafood_store_id',
  storeNom: 'soutrafood_store_nom',
}

export function saveUserSession({ token, nom_complet }) {
  localStorage.setItem(KEYS.userToken, token)
  localStorage.setItem(KEYS.userName, nom_complet)
}
export function getUserToken() {
  return localStorage.getItem(KEYS.userToken)
}
export function getUserName() {
  return localStorage.getItem(KEYS.userName)
}
export function clearUserSession() {
  localStorage.removeItem(KEYS.userToken)
  localStorage.removeItem(KEYS.userName)
}

export function saveStoreSession({ token, id, nom }) {
  localStorage.setItem(KEYS.storeToken, token)
  localStorage.setItem(KEYS.storeId, String(id))
  localStorage.setItem(KEYS.storeNom, nom)
}
export function getStoreToken() {
  return localStorage.getItem(KEYS.storeToken)
}
export function getStoreId() {
  const v = localStorage.getItem(KEYS.storeId)
  return v ? Number(v) : null
}
export function getStoreNom() {
  return localStorage.getItem(KEYS.storeNom)
}
export function clearStoreSession() {
  localStorage.removeItem(KEYS.storeToken)
  localStorage.removeItem(KEYS.storeId)
  localStorage.removeItem(KEYS.storeNom)
}
