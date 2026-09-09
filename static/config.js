// static/config.js
const API_BASE_URL = "http://127.0.0.1:8010";

// Construit l'en-tête Authorization à partir d'un token stocké en localStorage.
// Ne décode jamais le JWT côté client : le token est un opaque bearer, c'est
// le serveur qui fait foi sur son contenu.
function authHeaders(tokenKey) {
    const token = localStorage.getItem(tokenKey);
    return token ? { 'Authorization': `Bearer ${token}` } : {};
}
