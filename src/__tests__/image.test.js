import { describe, expect, it } from "vitest";
import { resolveImageSrcSet, resolveImageUrl } from "../lib/image.js";

describe("resolveImageSrcSet", () => {
  it("offers 400w and 800w candidates for local seed JPEGs", () => {
    expect(resolveImageSrcSet("menu/beans.jpg")).toBe(`${resolveImageUrl("menu/beans-400.jpg")} 400w, ${resolveImageUrl("menu/beans.jpg")} 800w`);
    expect(resolveImageSrcSet("/menu/beans.jpeg")).toContain("beans-400.jpeg 400w");
  });

  it("offers 400w/800w candidates for Unsplash w=800 URLs", () => {
    const url = "https://images.unsplash.com/photo-1?auto=format&fit=crop&q=80&w=800";
    expect(resolveImageSrcSet(url)).toBe("https://images.unsplash.com/photo-1?auto=format&fit=crop&q=80&w=400 400w, https://images.unsplash.com/photo-1?auto=format&fit=crop&q=80&w=800 800w");
  });

  it("returns undefined for placeholders, legacy PNGs, remote and demo-uploaded images", () => {
    ["menu/placeholder.svg", "menu/legacy.png", "https://cdn.example/x.jpg", "https://images.unsplash.com/x?w=1200", "uploads/demo-1.jpg", "uploads/s3.jpg", "", undefined].forEach((src) =>
      expect(resolveImageSrcSet(src)).toBeUndefined(),
    );
  });
});
