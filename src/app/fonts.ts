import { Source_Sans_3 } from "next/font/google";
import localFont from "next/font/local";

// Polices partagées par `layout.tsx` et `global-error.tsx` : cette dernière
// remplace le layout racine, elle doit donc recharger les mêmes polices.
export const folioFont = localFont({
  src: [
    {
      path: "./fonts/im-fell-english-400-latin.woff2",
      style: "normal",
      weight: "400",
    },
    {
      path: "./fonts/im-fell-english-400-italic-latin.woff2",
      style: "italic",
      weight: "400",
    },
  ],
  display: "swap",
  variable: "--font-folio",
});

export const bodyFont = Source_Sans_3({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body",
});
