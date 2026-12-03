import { ProductForm } from "../../components/products/ProductForm";
import { ProductList } from "../../components/products/ProductList";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Produtos" };

export default function ProductsPage() {
  return (
    <div className="module-page">
      <header className="module-heading">
        <div>
          <h1>Produtos</h1>
          <p>
            Organize o catálogo, as categorias, os preços e as fotos dos seus
            produtos desidratados.
          </p>
        </div>
      </header>
      <ProductForm />
      <ProductList />
    </div>
  );
}
