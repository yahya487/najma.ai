import PptxGenJS from "pptxgenjs";
import type { PptxTheme, SlideDeck, SlideItem } from "../types";

export async function fetchSlideImageFromServer(slide: SlideItem): Promise<string | null> {
  try {
    const query = slide.searchQuery || slide.title || slide.imagePrompt;
    const response = await fetch(`/api/slide-image?query=${encodeURIComponent(query)}`, {
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { imageUrl?: string };
    if (typeof payload.imageUrl === "string" && payload.imageUrl.startsWith("data:image/")) {
      return payload.imageUrl;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Ensures every slide image is a base64 data URL before embedding in pptxgenjs:
 * - Already embedded base64 data URLs (returned by Imagen or Wikimedia server fetch) are reused immediately.
 * - Any missing or legacy non-data URL is re-fetched cleanly from /api/slide-image.
 */
export async function resolveSlideImageDataUrl(slide: SlideItem): Promise<string | null> {
  if (slide.imageUrl && slide.imageUrl.startsWith("data:image/")) {
    return slide.imageUrl;
  }
  return await fetchSlideImageFromServer(slide);
}

function makeFileName(topic: string): string {
  const slug = topic
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${slug || "najma-presentation"}.pptx`;
}

const THEME_PALETTES: Record<
  PptxTheme,
  {
    cobalt: string;
    cobaltMid: string;
    gold: string;
    goldMuted: string;
    alabaster: string;
    white: string;
    ink: string;
    slate: string;
    border: string;
  }
> = {
  "royal-fez": {
    cobalt: "0F3D68",
    cobaltMid: "164E82",
    gold: "D4AF37",
    goldMuted: "A6831E",
    alabaster: "FDFBF7",
    white: "FFFFFF",
    ink: "16263D",
    slate: "526782",
    border: "D6DFEB",
  },
  "emerald-gold": {
    cobalt: "0B6E4F",
    cobaltMid: "0E845F",
    gold: "D4AF37",
    goldMuted: "A6831E",
    alabaster: "F6FBF8",
    white: "FFFFFF",
    ink: "143026",
    slate: "486B5E",
    border: "CEE2D8",
  },
  sandstone: {
    cobalt: "8A4528",
    cobaltMid: "A85633",
    gold: "D4AF37",
    goldMuted: "A6831E",
    alabaster: "FDF8F2",
    white: "FFFFFF",
    ink: "33221A",
    slate: "755B4E",
    border: "E6D4C4",
  },
};

export async function downloadSlideDeckPptx(
  deck: SlideDeck,
  pptxTheme: PptxTheme = "royal-fez"
): Promise<void> {
  const COLORS = THEME_PALETTES[pptxTheme] || THEME_PALETTES["royal-fez"];
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9";
  pptx.author = "Najma";
  pptx.subject = deck.topic;
  pptx.title = deck.slides[0]?.title || deck.topic;

  const imageDataUrls = await Promise.all(
    deck.slides.map((slide) => resolveSlideImageDataUrl(slide))
  );

  const total = deck.slides.length;

  deck.slides.forEach((slideData, index) => {
    const slide = pptx.addSlide();
    const imgData = imageDataUrls[index];
    const isCover = index === 0;
    const slideNumber = `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;

    if (isCover) {
      slide.background = { color: COLORS.cobalt };

      slide.addShape(pptx.ShapeType.rect, {
        x: 0.65,
        y: 0.85,
        w: 0.9,
        h: 0.06,
        fill: { color: COLORS.gold },
        line: { color: COLORS.gold, width: 0 },
      });

      slide.addText(slideData.title, {
        x: 0.65,
        y: 1.15,
        w: imgData ? 4.85 : 8.7,
        h: 1.7,
        fontFace: "Georgia",
        fontSize: 34,
        bold: true,
        color: COLORS.white,
        valign: "top",
        breakLine: true,
      });

      const coverBullets = slideData.bullets.map((text) => ({
        text,
        options: {
          bullet: { code: "25C6", color: COLORS.gold },
          color: "DFE9F6",
          fontFace: "Arial",
          fontSize: 13.5,
          paraSpaceAfter: 8,
        },
      }));

      slide.addText(coverBullets, {
        x: 0.65,
        y: 3.05,
        w: imgData ? 4.85 : 8.2,
        h: 1.85,
        valign: "top",
      });

      if (imgData) {
        slide.addShape(pptx.ShapeType.rect, {
          x: 5.8,
          y: 0.82,
          w: 3.55,
          h: 3.98,
          fill: { color: COLORS.cobaltMid },
          line: { color: COLORS.gold, width: 1.2 },
        });
        slide.addImage({
          data: imgData,
          x: 5.9,
          y: 0.92,
          w: 3.35,
          h: 3.78,
          sizing: { type: "cover", w: 3.35, h: 3.78 },
        });
      }

      slide.addText("Najma", {
        x: 0.65,
        y: 5.05,
        w: 3,
        h: 0.3,
        fontFace: "Georgia",
        fontSize: 11,
        color: COLORS.gold,
      });
      slide.addText(slideNumber, {
        x: 8.1,
        y: 5.05,
        w: 1.25,
        h: 0.3,
        fontFace: "Arial",
        fontSize: 10,
        color: "9FB4CF",
        align: "right",
      });
      return;
    }

    slide.background = { color: COLORS.alabaster };

    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 10,
      h: 0.07,
      fill: { color: COLORS.cobalt },
      line: { color: COLORS.cobalt, width: 0 },
    });
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0.07,
      w: 2.2,
      h: 0.04,
      fill: { color: COLORS.gold },
      line: { color: COLORS.gold, width: 0 },
    });

    slide.addText(slideData.title, {
      x: 0.65,
      y: 0.48,
      w: 8.7,
      h: 0.72,
      fontFace: "Georgia",
      fontSize: 24,
      bold: true,
      color: COLORS.cobalt,
      valign: "middle",
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: 0.65,
      y: 1.25,
      w: 8.7,
      h: 0.015,
      fill: { color: COLORS.border },
      line: { color: COLORS.border, width: 0 },
    });

    const imageOnLeft = index % 2 === 0 && Boolean(imgData);
    const textX = imageOnLeft ? 4.82 : 0.65;
    const textW = imgData ? 4.53 : 8.7;
    const imgX = imageOnLeft ? 0.65 : 5.5;

    const bulletItems = slideData.bullets.map((text) => ({
      text,
      options: {
        bullet: { code: "2022", color: COLORS.goldMuted },
        color: COLORS.ink,
        fontFace: "Arial",
        fontSize: 15,
        lineSpacingMultiple: 1.22,
        paraSpaceAfter: 12,
      },
    }));

    slide.addText(bulletItems, {
      x: textX,
      y: 1.55,
      w: textW,
      h: 3.3,
      valign: "top",
    });

    if (imgData) {
      slide.addShape(pptx.ShapeType.rect, {
        x: imgX - 0.05,
        y: 1.52,
        w: 3.9,
        h: 3.05,
        fill: { color: COLORS.white },
        line: { color: COLORS.border, width: 0.9 },
      });
      slide.addImage({
        data: imgData,
        x: imgX + 0.03,
        y: 1.6,
        w: 3.74,
        h: 2.89,
        sizing: { type: "cover", w: 3.74, h: 2.89 },
      });
    }

    slide.addText(deck.slides[0]?.title || deck.topic, {
      x: 0.65,
      y: 5.1,
      w: 6.8,
      h: 0.28,
      fontFace: "Arial",
      fontSize: 9.5,
      color: COLORS.slate,
    });
    slide.addText(slideNumber, {
      x: 8.1,
      y: 5.1,
      w: 1.25,
      h: 0.28,
      fontFace: "Arial",
      fontSize: 9.5,
      color: COLORS.slate,
      align: "right",
    });
  });

  await pptx.writeFile({ fileName: makeFileName(deck.slides[0]?.title || deck.topic) });
}
