import { jsPDF } from "jspdf";
import type { PdfDocument, PdfSection } from "../types";

export async function fetchSectionImageFromServer(
  section: Pick<PdfSection, "searchQuery" | "heading" | "imagePrompt">
): Promise<string | null> {
  try {
    const query = section.searchQuery || section.heading || section.imagePrompt || "";
    if (!query.trim()) return null;
    const response = await fetch(
      `/api/slide-image?query=${encodeURIComponent(query)}`,
      { signal: AbortSignal.timeout(20000) }
    );
    if (!response.ok) return null;
    const payload = (await response.json()) as { imageUrl?: string };
    if (
      typeof payload.imageUrl === "string" &&
      payload.imageUrl.startsWith("data:image/")
    ) {
      return payload.imageUrl;
    }
    return null;
  } catch {
    return null;
  }
}

interface NormalizedImage {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Converts any data:image/* (WebP, PNG, JPEG) via an offscreen canvas into a
 * clean JPEG data URL so jsPDF always embeds photos without format errors.
 */
async function normalizeImageForPdf(
  dataUrl: string
): Promise<NormalizedImage | null> {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || 800;
        const naturalH = img.naturalHeight || 600;
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
        const targetW = Math.max(1, Math.round(naturalW * scale));
        const targetH = Math.max(1, Math.round(naturalH * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = "#FDFBF7";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const jpegUrl = canvas.toDataURL("image/jpeg", 0.88);
        resolve({ dataUrl: jpegUrl, width: targetW, height: targetH });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function makePdfFileName(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${slug || "najma-report"}.pdf`;
}

function drawEightPointStar(
  pdf: jsPDF,
  cx: number,
  cy: number,
  r: number,
  color: [number, number, number],
  lineWidth = 1.2
) {
  pdf.setDrawColor(color[0], color[1], color[2]);
  pdf.setLineWidth(lineWidth);
  const s = r * 0.72;
  // Square 1
  pdf.rect(cx - s, cy - s, s * 2, s * 2, "S");
  // Rotated square 2 (diamond)
  const pts = [
    [cx, cy - r],
    [cx + r, cy],
    [cx, cy + r],
    [cx - r, cy],
  ];
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    pdf.line(a[0], a[1], b[0], b[1]);
  }
}

export async function downloadPdfDocument(doc: PdfDocument): Promise<void> {
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });

  const pageW = pdf.internal.pageSize.getWidth(); // 595.28
  const pageH = pdf.internal.pageSize.getHeight(); // 841.89
  const margin = 52;
  const contentW = pageW - margin * 2;

  const FEZ_BLUE: [number, number, number] = [15, 61, 104];
  const GOLD: [number, number, number] = [212, 175, 55];
  const EMERALD: [number, number, number] = [11, 110, 79];
  const TERRACOTTA: [number, number, number] = [200, 90, 50];
  const IVORY: [number, number, number] = [253, 251, 247];
  const INK: [number, number, number] = [22, 38, 61];
  const SLATE: [number, number, number] = [82, 103, 130];

  // Prepare normalized JPEG images in parallel
  const sectionImages = await Promise.all(
    doc.sections.map(async (section) => {
      const rawUrl =
        section.imageUrl && section.imageUrl.startsWith("data:image/")
          ? section.imageUrl
          : await fetchSectionImageFromServer(section);
      if (!rawUrl) return null;
      return normalizeImageForPdf(rawUrl);
    })
  );

  // ---------- COVER PAGE ----------
  pdf.setFillColor(...FEZ_BLUE);
  pdf.rect(0, 0, pageW, pageH, "F");

  // Subtle decorative gold double border
  pdf.setDrawColor(...GOLD);
  pdf.setLineWidth(1.5);
  pdf.rect(28, 28, pageW - 56, pageH - 56, "S");
  pdf.setLineWidth(0.5);
  pdf.rect(35, 35, pageW - 70, pageH - 70, "S");

  // Corner 8-pointed stars
  drawEightPointStar(pdf, 58, 58, 10, GOLD, 0.9);
  drawEightPointStar(pdf, pageW - 58, 58, 10, GOLD, 0.9);
  drawEightPointStar(pdf, 58, pageH - 58, 10, GOLD, 0.9);
  drawEightPointStar(pdf, pageW - 58, pageH - 58, 10, GOLD, 0.9);

  // Top jewel accent strip
  pdf.setFillColor(...GOLD);
  pdf.rect(margin, 105, 76, 3.5, "F");
  pdf.setFillColor(...EMERALD);
  pdf.rect(margin + 84, 105, 36, 3.5, "F");
  pdf.setFillColor(...TERRACOTTA);
  pdf.rect(margin + 128, 105, 22, 3.5, "F");

  // Cover title
  pdf.setTextColor(...IVORY);
  pdf.setFont("times", "bold");
  pdf.setFontSize(34);
  const titleLines = pdf.splitTextToSize(doc.title, contentW);
  let coverY = 165;
  pdf.text(titleLines, margin, coverY);
  coverY += titleLines.length * 40 + 18;

  // Subtitle
  if (doc.subtitle) {
    pdf.setTextColor(216, 228, 244);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(13.5);
    const subLines = pdf.splitTextToSize(doc.subtitle, contentW - 24);
    pdf.text(subLines, margin, coverY);
    coverY += subLines.length * 20 + 24;
  }

  // Hero cover photo from first section that has one
  const coverImg = sectionImages.find((img) => img !== null) ?? null;
  if (coverImg) {
    const maxHeroH = Math.min(310, pageH - coverY - 175);
    if (maxHeroH > 140) {
      const ratio = coverImg.width / coverImg.height;
      let drawW = contentW;
      let drawH = drawW / ratio;
      if (drawH > maxHeroH) {
        drawH = maxHeroH;
        drawW = drawH * ratio;
      }
      const imgX = (pageW - drawW) / 2;
      const imgY = coverY + 6;
      pdf.setFillColor(20, 74, 124);
      pdf.rect(imgX - 5, imgY - 5, drawW + 10, drawH + 10, "F");
      pdf.setDrawColor(...GOLD);
      pdf.setLineWidth(1);
      pdf.rect(imgX - 5, imgY - 5, drawW + 10, drawH + 10, "S");
      pdf.addImage(coverImg.dataUrl, "JPEG", imgX, imgY, drawW, drawH);
    }
  }

  // Cover footer
  drawEightPointStar(pdf, margin + 8, pageH - 102, 7, GOLD, 0.9);
  pdf.setTextColor(...GOLD);
  pdf.setFont("times", "bold");
  pdf.setFontSize(13);
  pdf.text("Najma", margin + 24, pageH - 98);
  pdf.setTextColor(216, 228, 244);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  pdf.text("Beyond the Limits", margin + 70, pageH - 98);

  const dateLabel = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  pdf.text(`${doc.sections.length} Sections  ·  ${dateLabel}`, margin, pageH - 76);

  // ---------- CONTENT PAGES ----------
  const paintPageChrome = () => {
    pdf.setFillColor(...IVORY);
    pdf.rect(0, 0, pageW, pageH, "F");

    // Top Moroccan jewel hairline
    pdf.setFillColor(...FEZ_BLUE);
    pdf.rect(0, 0, pageW, 6, "F");
    pdf.setFillColor(...GOLD);
    pdf.rect(0, 6, 150, 3, "F");
    pdf.setFillColor(...EMERALD);
    pdf.rect(150, 6, 65, 3, "F");
    pdf.setFillColor(...TERRACOTTA);
    pdf.rect(215, 6, 38, 3, "F");
  };

  let cursorY = margin + 12;
  const bottomLimit = pageH - 64;

  const startNewContentPage = () => {
    pdf.addPage();
    paintPageChrome();
    cursorY = margin + 12;
  };

  const ensureSpace = (needed: number) => {
    if (cursorY + needed > bottomLimit) {
      startNewContentPage();
    }
  };

  startNewContentPage();

  doc.sections.forEach((section, idx) => {
    const img = sectionImages[idx];

    // Give major sections room at top; start fresh page if near bottom
    if (idx > 0 && cursorY > bottomLimit - 210) {
      startNewContentPage();
    } else if (idx > 0) {
      cursorY += 14;
      pdf.setDrawColor(212, 175, 55);
      pdf.setLineWidth(0.6);
      pdf.line(margin, cursorY, pageW - margin, cursorY);
      cursorY += 22;
    }

    // Section number label
    pdf.setTextColor(...GOLD);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9.5);
    pdf.text(`SECTION ${String(idx + 1).padStart(2, "0")}`, margin, cursorY);
    cursorY += 16;

    // Heading
    pdf.setTextColor(...FEZ_BLUE);
    pdf.setFont("times", "bold");
    pdf.setFontSize(20);
    const headingLines = pdf.splitTextToSize(section.heading, contentW);
    ensureSpace(headingLines.length * 24 + 12);
    pdf.text(headingLines, margin, cursorY);
    cursorY += headingLines.length * 24 + 8;

    // Section photo
    if (img) {
      const ratio = img.width / img.height;
      let drawW = contentW;
      let drawH = drawW / ratio;
      const maxH = 240;
      if (drawH > maxH) {
        drawH = maxH;
        drawW = drawH * ratio;
      }
      ensureSpace(drawH + 22);
      const imgX = margin + (contentW - drawW) / 2;
      pdf.setFillColor(255, 255, 255);
      pdf.rect(imgX - 4, cursorY - 4, drawW + 8, drawH + 8, "F");
      pdf.setDrawColor(212, 175, 55);
      pdf.setLineWidth(0.75);
      pdf.rect(imgX - 4, cursorY - 4, drawW + 8, drawH + 8, "S");
      pdf.addImage(img.dataUrl, "JPEG", imgX, cursorY, drawW, drawH);
      cursorY += drawH + 20;
    }

    // Paragraphs
    pdf.setTextColor(...INK);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10.8);
    for (const para of section.paragraphs) {
      const lines = pdf.splitTextToSize(para, contentW);
      for (const line of lines) {
        ensureSpace(17);
        pdf.text(line, margin, cursorY);
        cursorY += 16;
      }
      cursorY += 7;
    }

    // Bullets
    if (section.bullets && section.bullets.length > 0) {
      cursorY += 2;
      for (const bullet of section.bullets) {
        const bLines = pdf.splitTextToSize(bullet, contentW - 18);
        ensureSpace(bLines.length * 16 + 6);
        pdf.setFillColor(...GOLD);
        pdf.circle(margin + 5, cursorY - 3.5, 2.3, "F");
        pdf.setTextColor(...INK);
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(10.5);
        for (let l = 0; l < bLines.length; l++) {
          pdf.text(bLines[l], margin + 16, cursorY);
          cursorY += 15.5;
        }
        cursorY += 4;
      }
    }
  });

  // Add page numbers & footer to all content pages (skip cover page 1)
  const totalPages = pdf.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setDrawColor(212, 175, 55);
    pdf.setLineWidth(0.45);
    pdf.line(margin, pageH - 46, pageW - margin, pageH - 46);

    pdf.setTextColor(...SLATE);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.5);
    pdf.text(`Najma  ·  Beyond the Limits  ·  ${doc.title.slice(0, 48)}`, margin, pageH - 31);
    pdf.text(`Page ${p - 1} of ${totalPages - 1}`, pageW - margin, pageH - 31, {
      align: "right",
    });
  }

  pdf.save(makePdfFileName(doc.title));
}
