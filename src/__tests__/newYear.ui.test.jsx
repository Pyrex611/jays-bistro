import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NewYearContext } from "../context/NewYearContext.js";
import NewYearCountdown from "../components/layout/NewYearCountdown.jsx";
import NewYearCelebration from "../components/celebration/NewYearCelebration.jsx";

const base = { year: 2027, targetMs: 0, dismissed: false, dismissCelebration: () => {}, startFinalPreview: () => {}, skipToCelebration: () => {}, active: true, testOverride: false, isPreview: false };

describe("New Year UI", () => {
  it("header pill shows compact countdown and full accessible label", () => {
    const html = renderToStaticMarkup(
      <NewYearContext.Provider value={{ ...base, phase: "countdown", msLeft: 12 * 86_400_000 + 4 * 3_600_000 }}>
        <NewYearCountdown />
      </NewYearContext.Provider>,
    );
    expect(html).toContain("12d 4h");
    expect(html).toContain("<button");
    expect(html).toContain('aria-label="New Year 2027 in 12 days 4 hours. Open the countdown preview."');
  });

  it("hides the pill outside the countdown phase and without a provider", () => {
    expect(renderToStaticMarkup(<NewYearCountdown />)).toBe("");
    expect(renderToStaticMarkup(<NewYearContext.Provider value={{ ...base, phase: "final", msLeft: 5000 }}><NewYearCountdown /></NewYearContext.Provider>)).toBe("");
  });

  it("central overlay shows the final 10 seconds then the fireworks celebration", () => {
    const finalHtml = renderToStaticMarkup(
      <NewYearContext.Provider value={{ ...base, phase: "final", msLeft: 9_400 }}>
        <NewYearCelebration />
      </NewYearContext.Provider>,
    );
    expect(finalHtml).toContain('data-newyear-phase="final"');
    expect(finalHtml).toContain("New Year 2027");
    expect(finalHtml).toContain(">10<");
    expect(finalHtml).toContain('aria-label="Skip to the Happy New Year celebration"');
    expect(finalHtml).not.toContain("Tap the number to preview the celebration.");
    const previewHtml = renderToStaticMarkup(
      <NewYearContext.Provider value={{ ...base, phase: "final", msLeft: 9_400, isPreview: true }}>
        <NewYearCelebration />
      </NewYearContext.Provider>,
    );
    expect(previewHtml).toContain("Tap the number to preview the celebration.");

    const celebrateHtml = renderToStaticMarkup(
      <NewYearContext.Provider value={{ ...base, phase: "celebrate", msLeft: 0 }}>
        <NewYearCelebration />
      </NewYearContext.Provider>,
    );
    expect(celebrateHtml).toContain("Happy New Year!");
    expect(celebrateHtml).toContain("2027 is here.");
    expect(celebrateHtml).toContain("Back to the menu");
    expect(celebrateHtml).toContain("<canvas");
  });

  it("celebration hides after dismissal", () => {
    const html = renderToStaticMarkup(
      <NewYearContext.Provider value={{ ...base, phase: "celebrate", msLeft: 0, dismissed: true }}>
        <NewYearCelebration />
      </NewYearContext.Provider>,
    );
    expect(html).toBe("");
  });
});
