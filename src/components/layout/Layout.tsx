import type { ReactNode } from "react";
import Link from "next/link";

import { Header } from "./Header";
import { PersistenceStatus } from "./PersistenceStatus";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell" data-theme="katorzinha">
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <Header />
      <div className="app-main">
        <div className="app-topbar">
          <span className="topbar-context">Katorzinha · gestão do negócio</span>
          <div className="topbar-actions">
            <PersistenceStatus />
            <Link className="topbar-link" href="/sales">
              Nova venda
            </Link>
          </div>
        </div>
        <main id="conteudo" tabIndex={-1} className="workspace">
          {children}
        </main>
        <footer className="app-footer">
          Katorzinha · seus registros ficam salvos neste dispositivo.
        </footer>
      </div>
    </div>
  );
}
