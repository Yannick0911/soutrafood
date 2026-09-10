export function pendingPickups(orders) {
  return orders.filter((order) => order.statut === 'en_attente')
}
