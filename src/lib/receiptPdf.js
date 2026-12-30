/**
 * Receipt → real PDF download. Captures the live receipt DOM exactly as shown on the site (fonts, colours, stamp,
 * logo) with html2canvas, then lays it onto an A4 cream page with jsPDF. Both libraries load lazily on click only.
 */
export const receiptPdfFilename = (receipt = {}) =>
  `Jays-Bistro-receipt-${String(receipt.code || receipt.id || "order").replace(/[^\w-]/g, "")}.pdf`;

export async function downloadReceiptPdf(element, receipt) {
  if (!element) throw new Error("Receipt element not found.");
  if (typeof document !== "undefined" && document.fonts?.ready) await document.fonts.ready.catch(() => {});
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);

  const canvas = await html2canvas(element, {
    scale: Math.min(2, Math.max(1.5, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1.5)),
    backgroundColor: "#FDFCF6",
    useCORS: true,
    logging: false,
  });
  const image = canvas.toDataURL("image/jpeg", 0.92);

  const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  pdf.setFillColor(251, 248, 238); // cream page to match the site paper
  pdf.rect(0, 0, pageW, pageH, "F");

  const margin = 32;
  const ratio = Math.min((pageW - margin * 2) / canvas.width, (pageH - margin * 2) / canvas.height);
  const width = canvas.width * ratio;
  const height = canvas.height * ratio;
  pdf.addImage(image, "JPEG", (pageW - width) / 2, margin, width, height, undefined, "FAST");
  pdf.save(receiptPdfFilename(receipt));
}
