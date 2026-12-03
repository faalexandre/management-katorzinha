import type { ProductCategory } from "../types";

export type CatalogEntry = {
  name: string;
  category: ProductCategory;
  /** Prix de la liste, en kwanzas : point de départ, à ajuster à la main. */
  unitPrice: number;
};

// Catalogue des « Desidratados da Katorzinha », d'après la liste de prix.
// Les sections 4 et 5 de la liste n'étaient pas disponibles : elles pourront
// être ajoutées ici (ou créées dans l'écran Produtos).
export const CATALOG: readonly CatalogEntry[] = [
  // Frutas desidratadas
  { category: "Frutas desidratadas", name: "Ananás desidratado 50gr", unitPrice: 2700 },
  { category: "Frutas desidratadas", name: "Banana desidratada 50gr", unitPrice: 2860 },
  { category: "Frutas desidratadas", name: "Citrinos desidratados 50gr", unitPrice: 2050 },
  { category: "Frutas desidratadas", name: "Coco desidratado 35gr", unitPrice: 2035 },
  { category: "Frutas desidratadas", name: "Flocos de frutas 25gr", unitPrice: 1800 },
  { category: "Frutas desidratadas", name: "Kiwi desidratado 30gr", unitPrice: 4100 },
  { category: "Frutas desidratadas", name: "Maçã desidratada 50gr", unitPrice: 2730 },
  { category: "Frutas desidratadas", name: "Mamão desidratado 50gr", unitPrice: 1900 },
  { category: "Frutas desidratadas", name: "Manga desidratada 50gr", unitPrice: 2830 },
  { category: "Frutas desidratadas", name: "Melancia 50gr", unitPrice: 3860 },
  { category: "Frutas desidratadas", name: "Melão desidratado 40gr", unitPrice: 2500 },
  { category: "Frutas desidratadas", name: "Mix de frutos 100gr", unitPrice: 8690 },
  { category: "Frutas desidratadas", name: "Mix frutos 50gr", unitPrice: 4200 },
  { category: "Frutas desidratadas", name: "Morango desidratado 30gr", unitPrice: 3400 },
  { category: "Frutas desidratadas", name: "Pera desidratada 50gr", unitPrice: 2640 },
  { category: "Frutas desidratadas", name: "Pitaya desidratada 50gr", unitPrice: 3020 },
  { category: "Frutas desidratadas", name: "Uva desidratada", unitPrice: 2000 },

  // Chás e infusões
  { category: "Chás e infusões", name: "Chá camomila", unitPrice: 1650 },
  { category: "Chás e infusões", name: "Chá canela + maçã", unitPrice: 2200 },
  { category: "Chás e infusões", name: "Chá caxinde", unitPrice: 1100 },
  { category: "Chás e infusões", name: "Chá de alecrim", unitPrice: 1700 },
  { category: "Chás e infusões", name: "Chá de eucalipto", unitPrice: 1100 },
  { category: "Chás e infusões", name: "Chá de frutos", unitPrice: 1650 },
  { category: "Chás e infusões", name: "Chá de menta", unitPrice: 1550 },
  { category: "Chás e infusões", name: "Chá de moringa", unitPrice: 1100 },
  { category: "Chás e infusões", name: "Chá de rosas", unitPrice: 2300 },
  { category: "Chás e infusões", name: "Chá hibisco + canela", unitPrice: 1930 },
  { category: "Chás e infusões", name: "Chá Katorzinha", unitPrice: 2750 },
  { category: "Chás e infusões", name: "Chá laranja+", unitPrice: 1340 },
  { category: "Chás e infusões", name: "Chá seca Katorzinha", unitPrice: 1930 },

  // Temperos e especiarias
  { category: "Temperos e especiarias", name: "Alho granulado", unitPrice: 1680 },
  { category: "Temperos e especiarias", name: "Cebola desidratada em pó 30gr", unitPrice: 2930 },
  { category: "Temperos e especiarias", name: "Cravo da índia saqueta", unitPrice: 2100 },
  { category: "Temperos e especiarias", name: "Flor de anis saqueta", unitPrice: 2100 },
  { category: "Temperos e especiarias", name: "Gengibre em pó", unitPrice: 1500 },
  { category: "Temperos e especiarias", name: "Flocos de cebola 1un", unitPrice: 2100 },
  { category: "Temperos e especiarias", name: "Pau de canela 50gr", unitPrice: 2500 },
  { category: "Temperos e especiarias", name: "Sal de Vin", unitPrice: 1700 },
  { category: "Temperos e especiarias", name: "Sal do Himalaia aromatizado", unitPrice: 2780 },
  { category: "Temperos e especiarias", name: "Tempero Afrodisíaco", unitPrice: 2910 },
  { category: "Temperos e especiarias", name: "Tempero Katorzinha", unitPrice: 2900 },
  { category: "Temperos e especiarias", name: "Tempero Mumuíla mix ervas", unitPrice: 2380 },
  { category: "Temperos e especiarias", name: "Tempero Rabugento 1un", unitPrice: 2380 },
  { category: "Temperos e especiarias", name: "Tempero Sal Verde", unitPrice: 2100 },
  { category: "Temperos e especiarias", name: "Tempero Terra", unitPrice: 2230 },
  { category: "Temperos e especiarias", name: "Tomate em pó 40gr", unitPrice: 2600 },
  { category: "Temperos e especiarias", name: "Tomateira c/ tomate em pó", unitPrice: 19000 },
  { category: "Temperos e especiarias", name: "Tomate desidratado 50gr", unitPrice: 1600 },

  // Bombons e doces (« Bombons, doces e produtos de confeitaria »)
  { category: "Bombons e doces", name: "Bolos secos 1un", unitPrice: 1600 },
  { category: "Bombons e doces", name: "Bombons de caju 12 un", unitPrice: 11650 },
  { category: "Bombons e doces", name: "Bombons de coco e chocolate 12 un", unitPrice: 8900 },
  { category: "Bombons e doces", name: "Bombons de flocos de arroz 12 un", unitPrice: 7400 },
  { category: "Bombons e doces", name: "Bombons de frutos 12un", unitPrice: 10050 },
  { category: "Bombons e doces", name: "Bombons de quinoa 12un", unitPrice: 9600 },
  { category: "Bombons e doces", name: "Paracuca 1un", unitPrice: 2000 },
  { category: "Bombons e doces", name: "Pirulitos de chá 6un + copo", unitPrice: 3570 },
  { category: "Bombons e doces", name: "Rolinhos de frutas 0 açúcar", unitPrice: 4120 },

  // Snacks e energéticos (« Snacks e produtos energéticos »)
  { category: "Snacks e energéticos", name: "Banana chips", unitPrice: 1500 },
  { category: "Snacks e energéticos", name: "Barra mix frutos 2un", unitPrice: 2600 },
  { category: "Snacks e energéticos", name: "Barras fitness c/ chocolate 1un", unitPrice: 1900 },
  { category: "Snacks e energéticos", name: "Barras fitness simples 1un", unitPrice: 1450 },
  { category: "Snacks e energéticos", name: "Bolas energéticas cobertura choc 2un", unitPrice: 3800 },
  { category: "Snacks e energéticos", name: "Bolas energéticas cobertura choc 6un", unitPrice: 10900 },
  { category: "Snacks e energéticos", name: "Bolas energéticas mix 2 un", unitPrice: 3400 },
  { category: "Snacks e energéticos", name: "Bolas energéticas mix 6un", unitPrice: 9200 },
  { category: "Snacks e energéticos", name: "Bolas energéticas simples 2un", unitPrice: 3550 },
  { category: "Snacks e energéticos", name: "Bolas energéticas simples 6un", unitPrice: 8930 },

  // Boxes e conjuntos
  { category: "Boxes e conjuntos", name: "Box Katorzinha", unitPrice: 36200 },
  { category: "Boxes e conjuntos", name: "Box Large Rabugenta", unitPrice: 54460 },
  { category: "Boxes e conjuntos", name: "Mini box frutos", unitPrice: 25500 },
  { category: "Boxes e conjuntos", name: "Conjunto 2 saleiros Katorzinha", unitPrice: 2300 },
  { category: "Boxes e conjuntos", name: "Kit saleiros c/ 3 recargas de tempero e 2 potes", unitPrice: 9600 },

  // Mel, óleos e conservas
  { category: "Mel, óleos e conservas", name: "Mel puro 100ml", unitPrice: 1780 },
  { category: "Mel, óleos e conservas", name: "Mel puro 300ml", unitPrice: 4250 },
  { category: "Mel, óleos e conservas", name: "Mel puro 1LT", unitPrice: 10000 },
  { category: "Mel, óleos e conservas", name: "Óleo de palma 1L", unitPrice: 2400 },
  { category: "Mel, óleos e conservas", name: "Tomate desidratado conservado no azeite", unitPrice: 4300 },
];
