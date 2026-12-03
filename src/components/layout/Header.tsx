"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavigationItem = {
  href: string;
  label: string;
  icon:
    | "overview"
    | "products"
    | "sales"
    | "expenses"
    | "debts"
    | "reports"
    | "tickets"
    | "settings";
};

const navigation: NavigationItem[] = [
  { href: "/", label: "Visão geral", icon: "overview" },
  { href: "/products", label: "Produtos", icon: "products" },
  { href: "/sales", label: "Vendas", icon: "sales" },
  { href: "/expenses", label: "Despesas", icon: "expenses" },
  { href: "/debts", label: "Dívidas de clientes", icon: "debts" },
  { href: "/reports", label: "Relatórios", icon: "reports" },
  { href: "/tickets", label: "Imprimir tickets", icon: "tickets" },
  { href: "/settings", label: "Configurações", icon: "settings" },
];

function NavigationIcon({ name }: { name: NavigationItem["icon"] }) {
  const paths: Record<NavigationItem["icon"], React.ReactNode> = {
    overview: (
      <>
        <path d="M3.5 18.5h17" />
        <path d="M6 15.5v-4" />
        <path d="M11 15.5v-8" />
        <path d="M16 15.5v-6" />
        <path d="M20 15.5v-11" />
      </>
    ),
    products: (
      <>
        <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
        <path d="m4.5 7.7 7.5 4.4 7.5-4.4M12 12.2V21" />
      </>
    ),
    sales: (
      <>
        <path d="M6 3.5h12v17l-3-1.8-3 1.8-3-1.8-3 1.8v-17Z" />
        <path d="M9 8h6M9 12h6M9 16h3" />
      </>
    ),
    expenses: (
      <>
        <path d="M4 6.5h15a2 2 0 0 1 2 2v10H5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2h13" />
        <path d="M21 11.5h-5a2 2 0 0 0 0 4h5M16 13.5h.01" />
      </>
    ),
    debts: (
      <>
        <path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20" />
        <circle cx="9.5" cy="7" r="3.5" />
        <path d="M17 11a3.5 3.5 0 1 0 0-7M21 20v-1.5a4 4 0 0 0-3-3.87" />
      </>
    ),
    reports: (
      <>
        <path d="M4 19.5h16" />
        <path d="M6.5 16v-4M11 16V7M15.5 16v-6M20 16V4.5" />
      </>
    ),
    tickets: (
      <>
        <path d="M6 3.5h12v17l-3-1.8-3 1.8-3-1.8-3 1.8v-17Z" />
        <path d="M9 8h6M9 12h6M9 16h3" />
      </>
    ),
    settings: (
      <>
        <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
        <path d="m19.4 13.5 1.1.8-1.4 2.4-1.3-.5a7.8 7.8 0 0 1-1.4.8l-.2 1.4h-2.8l-.3-1.4a7.8 7.8 0 0 1-1.5-.8l-1.2.5L9 14.3l1.1-.8a7.1 7.1 0 0 1 0-1.7L9 11l1.4-2.4 1.2.5a7.8 7.8 0 0 1 1.5-.8l.3-1.4h2.8l.2 1.4a7.8 7.8 0 0 1 1.4.8l1.3-.5 1.4 2.4-1.1.8a7.1 7.1 0 0 1 0 1.7Z" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.6"
      viewBox="0 0 24 24"
    >
      {paths[name]}
    </svg>
  );
}

/** Logo « Desidratados da Katorzinha » (version claire : fond brun du menu). */
function BrandLogo({ className }: { className: string }) {
  return (
    <Image
      className={className}
      src="/images/logo-katorzinha-claro.png"
      alt="Desidratados da Katorzinha"
      width={830}
      height={489}
      loading="eager"
    />
  );
}

function SidebarLink({ item, pathname }: { item: NavigationItem; pathname: string }) {
  const isActive = item.href === pathname;

  return (
    <Link
      className="sidebar-link"
      href={item.href}
      aria-current={isActive ? "page" : undefined}
    >
      <NavigationIcon name={item.icon} />
      <span>{item.label}</span>
    </Link>
  );
}

function MobileNavigationLink({
  item,
  pathname,
}: {
  item: NavigationItem;
  pathname: string;
}) {
  return (
    <Link
      className="mobile-nav-link"
      href={item.href}
      aria-current={item.href === pathname ? "page" : undefined}
    >
      {item.label}
    </Link>
  );
}

export function Header() {
  const pathname = usePathname();

  return (
    <>
      <aside className="app-sidebar">
        <Link
          className="brand-lockup"
          href="/"
          aria-label="Desidratados da Katorzinha, início"
        >
          <BrandLogo className="brand-logo" />
        </Link>

        <p className="sidebar-caption">Seu negócio</p>
        <nav className="sidebar-nav" aria-label="Navegação principal">
          {navigation.map((item) => (
            <SidebarLink
              key={item.href ?? item.label}
              item={item}
              pathname={pathname}
            />
          ))}
        </nav>

        <p className="sidebar-footer">
          Vendas, despesas e produtos desidratados em um só lugar.
        </p>
      </aside>

      <header className="mobile-navigation">
        <Link
          className="mobile-brand"
          href="/"
          aria-label="Desidratados da Katorzinha, início"
        >
          <BrandLogo className="mobile-brand-logo" />
        </Link>
        <nav className="mobile-nav-list" aria-label="Navegação principal">
          {navigation.map((item) => (
            <MobileNavigationLink
              key={item.href ?? item.label}
              item={item}
              pathname={pathname}
            />
          ))}
        </nav>
      </header>
    </>
  );
}
