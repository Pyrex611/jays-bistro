import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import MenuProvider from "../context/MenuProvider.jsx";
import NotFoundPage from "../pages/NotFoundPage.jsx";

describe("NotFoundPage", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/not-a-page"]}>
      <MenuProvider>
        <NotFoundPage />
      </MenuProvider>
    </MemoryRouter>,
  );

  it("renders a branded 404 with routes back into the storefront", () => {
    expect(html).toContain("404 · Off the menu");
    expect(html).toContain("This dish isn&#x27;t on the menu");
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/menu"');
    expect(html).toContain('href="/favorites"');
    expect(html).toContain('href="/profile"');
    expect(html).toContain("https://wa.me/2348062624447");
    expect(html).toContain("Origin by Pyrexx");
    expect(html).toContain('href="https://pyrexx.vercel.app"');
  });
});
