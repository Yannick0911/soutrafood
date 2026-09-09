// Largeur de contenu partagée par tous les écrans — les bandeaux (header,
// hero, nav) restent pleine largeur et posent leur propre fond ; c'est leur
// contenu qui passe par ce conteneur pour rester lisible/dense, comme dans
// l'ancien index.html/business.html (`max-w-6xl mx-auto px-6`).
export default function Container({ className = '', children }) {
  return <div className={`max-w-6xl mx-auto px-4 ${className}`}>{children}</div>
}
