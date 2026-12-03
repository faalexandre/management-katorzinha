import { describe, expect, test } from "vitest";
import { render } from "@testing-library/react";
import { ProductMark } from "./ProductMark";

describe("ProductMark", () => {
  test("rend un SVG décoratif masqué aux lecteurs d'écran", () => {
    const { container } = render(<ProductMark />);
    const svg = container.querySelector("svg");

    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute("aria-hidden", "true");
  });
});
