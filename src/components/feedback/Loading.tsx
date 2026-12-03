/**
 * Valeur de remplacement pendant le chargement : le tiret reste visible,
 * mais le lecteur d'écran lit « carregando » au lieu de « tiret ».
 */
export function Loading() {
  return (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">carregando</span>
    </>
  );
}
