type ErrorFallbackProps = {
  title?: string;
  message?: string;
  /** Identifiant d'erreur serveur (`error.digest`), à relier aux logs. */
  digest?: string;
  /** Relance le chargement (`retry` fourni par Next.js). */
  onRetry: () => void;
};

/**
 * Interface de secours commune à `error.tsx` et `global-error.tsx`.
 * Reprend les classes du dashboard (module-page, folio-panel…).
 * Composant purement visuel : aucune dépendance au contexte de l'app, car
 * `global-error.tsx` s'affiche sans `AppProvider` ni layout.
 */
export function ErrorFallback({
  title = "Algo deu errado",
  message = "Não foi possível carregar esta página. Seus registros continuam salvos neste dispositivo.",
  digest,
  onRetry,
}: ErrorFallbackProps) {
  return (
    <div className="module-page">
      <header className="module-heading">
        <div>
          <h1>{title}</h1>
          <p>{message}</p>
        </div>
      </header>

      <section className="folio-panel error-panel" role="alert">
        <h2>O que você pode fazer</h2>
        <p className="panel-note">
          Tente carregar novamente. Se o problema continuar, volte ao painel.
        </p>
        <div className="error-actions">
          <button className="topbar-link" type="button" onClick={onRetry}>
            Tentar novamente
          </button>
          {/* <a> et non <Link> : après une erreur, un rechargement complet
              repart d'un état sain, et <Link> n'existe pas hors layout. */}
          <a className="text-link" href="/">
            Voltar ao painel
          </a>
        </div>
        {digest && <p className="error-digest">Código do erro: {digest}</p>}
      </section>
    </div>
  );
}
