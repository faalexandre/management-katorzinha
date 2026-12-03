import Link from "next/link";

// Server Component : pas de "use client", donc rien de plus à charger sur
// chaque page (ce fichier est envoyé avec toutes les routes).
export default function NotFound() {
  return (
    <div className="module-page">
      <header className="module-heading">
        <div>
          <h1>Página não encontrada</h1>
          <p>O endereço que você abriu não existe ou foi movido.</p>
        </div>
      </header>

      <section className="folio-panel error-panel">
        <h2>Para onde ir agora?</h2>
        <p className="panel-note">Volte ao painel ou abra uma das áreas abaixo.</p>
        <div className="error-actions">
          <Link className="topbar-link" href="/">
            Voltar ao painel
          </Link>
          <Link className="text-link" href="/sales">
            Vendas
          </Link>
          <Link className="text-link" href="/expenses">
            Despesas
          </Link>
          <Link className="text-link" href="/products">
            Produtos
          </Link>
        </div>
      </section>
    </div>
  );
}
