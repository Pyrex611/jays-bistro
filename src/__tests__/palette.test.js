import { describe, expect, it } from "vitest";
import config from "../../tailwind.config.js";
import { contrastRatio } from "../lib/color.js";

const c = config.theme.extend.colors;

/** Guards the Espresso + Oat + Leaf + Ember palette: every documented text-on-surface pair stays ≥ 4.5:1. */
const PAIRS = [
  ["hero text on oat gradient (light stop)", c.leaf[950], c.oat[400], 4.5],
  ["hero text on oat gradient (dark stop)", c.leaf[950], c.oat[600], 4.5],
  ["hero title on oat gradient (dark stop)", c.leaf[900], c.oat[600], 4.5],
  ["product tile name area text on oat paper", c.ink[900], c.oat[100], 4.5],
  ["ember card text on soft ember", c.ember[900], c.ember[200], 4.5],
  ["ember card text on warm ember", c.ember[900], c.ember[300], 4.5],
  ["price chip text on action ember", c.leaf[950], c.ember[500], 4.5],
  ["primary button text on action leaf", "#FFFFFF", c.leaf[700], 4.5],
  ["secondary text on oat paper", c.ink[500], c.oat[100], 4.5],
  ["no-photo icon on oat tile (graphic, 3:1)", c.leaf[700], c.oat[500], 3],
  ["espresso canvas dish name", c.oat[50], c.espresso[900], 4.5],
  ["espresso canvas secondary text", c.espresso[200], c.espresso[900], 4.5],
  ["espresso canvas price", c.ember[400], c.espresso[900], 4.5],
  ["espresso inactive pill text", c.oat[100], c.espresso[800], 4.5],
  ["espresso search placeholder", c.espresso[300], c.espresso[800], 4.5],
];

describe("Espresso + Oat + Leaf + Ember palette", () => {
  it.each(PAIRS)("%s", (_label, text, surface, min) => {
    expect(contrastRatio(text, surface)).toBeGreaterThanOrEqual(min);
  });

  it("keeps surfaces light and actions saturated", () => {
    const light = (hex) => (Math.max(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))) + Math.min(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))) / 2 / 255;
    [c.oat[400], c.oat[500], c.oat[600], c.ember[200], c.ember[300], c.ember[400]].forEach((hex) => expect(light(hex), hex).toBeGreaterThan(0.5));
    [c.leaf[700], c.ember[500]].forEach((hex) => expect(light(hex), hex).toBeLessThan(0.55));
  });

  it("menu canvas is dark espresso with a warm hue", () => {
    const light = (hex) => (Math.max(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))) + Math.min(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))) / 2 / 255;
    expect(light(c.espresso[900])).toBeLessThan(0.3);
    const r = parseInt(c.espresso[900].slice(1, 3), 16);
    const g = parseInt(c.espresso[900].slice(3, 5), 16);
    const b = parseInt(c.espresso[900].slice(5, 7), 16);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  });

  it("brand anchors still match the logo", () => {
    expect(c.leaf[700].toLowerCase()).toBe("#286334");
    expect(c.ember[500].toLowerCase()).toBe("#e4830e");
    expect(c.oat[100].toLowerCase()).toBe("#fbf8ee");
  });

  it("only carries the four palette families (plus warm ink and OPay brand colours)", () => {
    expect(Object.keys(c).sort()).toEqual(["ember", "espresso", "ink", "leaf", "oat", "opay"]);
  });
});
