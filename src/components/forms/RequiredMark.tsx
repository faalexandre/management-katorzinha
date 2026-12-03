/** Astérisque visuel : masqué aux lecteurs d'écran, car `aria-required` suffit. */
export function RequiredMark() {
  return <span aria-hidden="true"> *</span>;
}

export function RequiredNote() {
  return (
    <p className="module-field-hint">Campos marcados com * são obrigatórios.</p>
  );
}
