import type { NextConfig } from "next";

// En-têtes de sécurité appliqués à toutes les routes.
// Le Content-Security-Policy n'est pas inclus : avec Next.js il exige un nonce
// généré par requête (donc un rendu dynamique) et doit autoriser `img-src data:`
// pour les photos de produits. À traiter dans un second temps (guide
// `content-security-policy` de la documentation Next.js).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
];

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
