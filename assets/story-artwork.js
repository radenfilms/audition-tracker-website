(function (root) {
  const SIZES = {
    story: {
      width: 1080,
      height: 1920,
      label: "Instagram Story",
      padX: 112,
      safeTop: 230,
      safeBottom: 255,
      maxFont: 80,
      minFont: 38,
      carouselFont: 58,
      carouselMaxLines: 10
    },
    portrait: {
      width: 1080,
      height: 1350,
      label: "Portrait post",
      padX: 102,
      safeTop: 106,
      safeBottom: 106,
      maxFont: 72,
      minFont: 36,
      carouselFont: 54,
      carouselMaxLines: 8
    },
    square: {
      width: 1080,
      height: 1080,
      label: "Square post",
      padX: 96,
      safeTop: 92,
      safeBottom: 92,
      maxFont: 66,
      minFont: 34,
      carouselFont: 48,
      carouselMaxLines: 6
    }
  };

  const TEMPLATES = {
    gold: {
      id: "gold",
      name: "The Journey",
      layout: "centered",
      background: "#0B0A08",
      backgroundEnd: "#15120C",
      glowPrimary: "rgba(197, 164, 110, 0.34)",
      glowSecondary: "rgba(197, 164, 110, 0.10)",
      tint: "rgba(16, 13, 9, 0.72)",
      accent: "#C5A46E",
      accentSoft: "rgba(197, 164, 110, 0.32)",
      text: "#F7F4EE",
      dim: "#D4C8B4"
    },
    turquoise: {
      id: "turquoise",
      name: "The Discovery",
      layout: "rail",
      background: "#070C0E",
      backgroundEnd: "#0C181C",
      glowPrimary: "rgba(29, 233, 182, 0.28)",
      glowSecondary: "rgba(197, 164, 110, 0.14)",
      tint: "rgba(7, 14, 16, 0.74)",
      accent: "#1DE9B6",
      accentSoft: "rgba(29, 233, 182, 0.32)",
      text: "#F4F7F6",
      dim: "#B9C9CC"
    },
    folly: {
      id: "folly",
      name: "The Rollercoaster",
      layout: "cinema",
      background: "#11070B",
      backgroundEnd: "#1C0B12",
      glowPrimary: "rgba(255, 50, 99, 0.32)",
      glowSecondary: "rgba(197, 164, 110, 0.16)",
      tint: "rgba(18, 7, 11, 0.74)",
      accent: "#FF3263",
      accentSoft: "rgba(255, 50, 99, 0.34)",
      text: "#FAF4F6",
      dim: "#E0C4CE"
    }
  };

  const BACKDROPS = {
    minimal: {
      id: "minimal",
      name: "Minimal dark",
      story: "",
      wide: ""
    },
    "waiting-room": {
      id: "waiting-room",
      name: "Waiting room",
      story: "/assets/cinematic/hero-audition-waiting-room-mobile.webp",
      wide: "/assets/cinematic/hero-audition-waiting-room.webp",
      focalX: 0.56,
      focalY: 0.48
    },
    stage: {
      id: "stage",
      name: "Stage light",
      story: "/assets/cinematic/hero-actor-stage-mobile.webp",
      wide: "/assets/cinematic/hero-actor-stage.webp",
      focalX: 0.52,
      focalY: 0.42
    },
    "golden-door": {
      id: "golden-door",
      name: "Backstage door",
      story: "/assets/cinematic/closing-actor-golden-light-mobile.webp",
      wide: "/assets/cinematic/closing-actor-golden-light.webp",
      focalX: 0.62,
      focalY: 0.48
    }
  };

  const LOGO_SRC = "/assets/at-logo.png";
  const imageCache = new Map();
  let grainPatternCanvas = null;
  let measureCtx = null;

  function getMeasureCtx() {
    if (!measureCtx) {
      const c = document.createElement("canvas");
      measureCtx = c.getContext("2d");
    }
    return measureCtx;
  }

  function loadImage(src) {
    if (!src) return Promise.resolve(null);
    if (imageCache.has(src)) return imageCache.get(src);
    const promise = new Promise(function (resolve) {
      const img = new Image();
      img.decoding = "async";
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
    imageCache.set(src, promise);
    return promise;
  }

  function getGrainTile() {
    if (grainPatternCanvas) return grainPatternCanvas;
    const tile = document.createElement("canvas");
    tile.width = 180;
    tile.height = 180;
    const gctx = tile.getContext("2d");
    const imgData = gctx.createImageData(tile.width, tile.height);
    const data = imgData.data;
    let seed = 1337;
    for (let i = 0; i < data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const v = (seed & 255);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 16;
    }
    gctx.putImageData(imgData, 0, 0);
    grainPatternCanvas = tile;
    return tile;
  }

  function drawCoverImage(ctx, img, width, height, focalX, focalY) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const scale = Math.max(width / iw, height / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (width - dw) * (focalX == null ? 0.5 : focalX);
    const dy = (height - dh) * (focalY == null ? 0.5 : focalY);
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function wrapText(ctx, text, maxWidth) {
    const paragraphs = String(text || "").trim().split(/\n+/);
    const lines = [];
    paragraphs.forEach(function (paragraph, index) {
      const words = paragraph.trim().split(/\s+/).filter(Boolean);
      let line = "";
      words.forEach(function (word) {
        const next = line ? line + " " + word : word;
        if (ctx.measureText(next).width <= maxWidth) {
          line = next;
        } else {
          if (line) lines.push(line);
          if (ctx.measureText(word).width <= maxWidth) {
            line = word;
          } else {
            let chunk = "";
            for (let i = 0; i < word.length; i += 1) {
              const cand = chunk + word[i];
              if (ctx.measureText(cand).width > maxWidth && chunk) {
                lines.push(chunk);
                chunk = word[i];
              } else {
                chunk = cand;
              }
            }
            line = chunk;
          }
        }
      });
      if (line) lines.push(line);
      if (index < paragraphs.length - 1) lines.push("");
    });
    return lines;
  }

  function fitStoryLines(ctx, rawText, maxWidth, availableHeight, size) {
    const text = String(rawText || "").trim();
    const step = 2;

    for (let fontSize = size.maxFont; fontSize >= size.minFont; fontSize -= step) {
      ctx.font = "500 " + fontSize + "px Fraunces, Georgia, serif";
      const lines = wrapText(ctx, text, maxWidth);
      const lineHeight = fontSize * 1.3;
      const totalH = lines.length * lineHeight;
      if (totalH <= availableHeight) {
        return { fontSize: fontSize, lineHeight: lineHeight, lines: lines, truncated: false };
      }
    }

    const minSize = size.minFont;
    const lineHeight = minSize * 1.3;
    ctx.font = "500 " + minSize + "px Fraunces, Georgia, serif";
    const reserveNote = 56;
    const maxLines = Math.max(3, Math.floor((availableHeight - reserveNote) / lineHeight));
    const allLines = wrapText(ctx, text, maxWidth);
    if (allLines.length <= maxLines) {
      return { fontSize: minSize, lineHeight: lineHeight, lines: allLines, truncated: false };
    }
    const clipped = allLines.slice(0, maxLines);
    while (clipped.length > 1 && clipped[clipped.length - 1] === "") clipped.pop();
    let last = clipped[clipped.length - 1].replace(/[.,;:!?—-\s]+$/, "");
    while (last.length > 8 && ctx.measureText(last + "…").width > maxWidth) {
      const cut = last.lastIndexOf(" ");
      last = cut > 4 ? last.slice(0, cut) : last.slice(0, -2);
    }
    clipped[clipped.length - 1] = last + "…";
    return { fontSize: minSize, lineHeight: lineHeight, lines: clipped, truncated: true };
  }

  function splitIntoSentences(paragraph) {
    const clean = String(paragraph || "").trim();
    if (!clean) return [];
    const parts = clean.match(/[^.!?…]+(?:[.!?…]+["”’')]*|$)/g);
    if (!parts) return [clean];
    return parts.map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function splitLongSentence(ctx, sentence, maxWidth, maxLines) {
    const words = String(sentence || "").trim().split(/\s+/).filter(Boolean);
    const chunks = [];
    let current = "";
    words.forEach(function (word) {
      const cand = current ? current + " " + word : word;
      if (!current || wrapText(ctx, cand, maxWidth).length <= maxLines) {
        current = cand;
      } else {
        chunks.push(current);
        current = word;
      }
    });
    if (current) chunks.push(current);
    return chunks;
  }

  function planSlides(story, options) {
    const opts = options || {};
    const text = String((story && story.text) || "").trim();
    if (!text) return [""];

    const sizeKey = SIZES[opts.size] ? opts.size : "story";
    const size = SIZES[sizeKey];
    const theme = TEMPLATES[opts.template] || TEMPLATES.gold;
    const hasRail = theme.layout === "rail";
    const textMaxW = hasRail ? (size.width - size.padX * 2 - 38) : (size.width - size.padX * 2);

    const ctx = getMeasureCtx();
    ctx.font = "500 " + size.carouselFont + "px Fraunces, Georgia, serif";

    const fullLines = wrapText(ctx, text, textMaxW);
    if (fullLines.length <= size.carouselMaxLines) {
      return [text];
    }

    const maxSlides = 8;
    const idealSlides = Math.min(maxSlides, Math.max(2, Math.ceil(fullLines.length / Math.max(3, size.carouselMaxLines - 1))));
    const targetLines = Math.max(3, Math.min(size.carouselMaxLines, Math.ceil(fullLines.length / idealSlides)));

    const paragraphs = text.split(/\n+/).map(function (p) { return p.trim(); }).filter(Boolean);
    const units = [];
    paragraphs.forEach(function (para, pIdx) {
      const sentences = splitIntoSentences(para);
      sentences.forEach(function (sentence, sIdx) {
        const chunks = wrapText(ctx, sentence, textMaxW).length > size.carouselMaxLines
          ? splitLongSentence(ctx, sentence, textMaxW, targetLines)
          : [sentence];
        chunks.forEach(function (chunk, cIdx) {
          units.push({
            text: chunk,
            newPara: pIdx > 0 && sIdx === 0 && cIdx === 0
          });
        });
      });
    });

    const slides = [];
    let current = "";
    units.forEach(function (unit) {
      if (!current) {
        current = unit.text;
        return;
      }
      const sep = unit.newPara ? "\n\n" : " ";
      const cand = current + sep + unit.text;
      const candLines = wrapText(ctx, cand, textMaxW).length;
      const currLines = wrapText(ctx, current, textMaxW).length;

      const preferBreakHere = unit.newPara && currLines >= Math.ceil(targetLines * 0.55) && slides.length < maxSlides - 1;
      const exceedsTarget = candLines > targetLines && currLines >= Math.ceil(targetLines * 0.65) && slides.length < maxSlides - 1;
      const exceedsHard = candLines > size.carouselMaxLines && slides.length < maxSlides - 1;

      if (preferBreakHere || exceedsTarget || exceedsHard) {
        slides.push(current);
        current = unit.text;
      } else {
        current = cand;
      }
    });
    if (current) slides.push(current);

    // Avoid a tiny orphan last slide when we can merge or rebalance cleanly
    if (slides.length >= 2) {
      const last = slides[slides.length - 1];
      const lastLines = wrapText(ctx, last, textMaxW).length;
      if (lastLines < 2 || last.length < 30) {
        const prev = slides[slides.length - 2];
        const merged = prev + " " + last;
        if (wrapText(ctx, merged, textMaxW).length <= size.carouselMaxLines + 1) {
          slides.splice(slides.length - 2, 2, merged);
        }
      }
    }

    return slides.length ? slides : [text];
  }

  function formatAttribution(story, options) {
    if (story.illustrative) return "Illustrative story";
    const forceAnon = !!(options && options.anonymous);
    if (forceAnon || story.anonymous || !story.displayName) return "Anonymous Actor";
    return story.location ? story.displayName + " · " + story.location : story.displayName;
  }

  function drawBackdrop(ctx, size, theme, backdropImg, backdropDef) {
    const w = size.width;
    const h = size.height;

    const baseGrad = ctx.createLinearGradient(0, 0, w * 0.25, h);
    baseGrad.addColorStop(0, theme.background);
    baseGrad.addColorStop(1, theme.backgroundEnd);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    if (backdropImg) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      drawCoverImage(ctx, backdropImg, w, h, backdropDef.focalX, backdropDef.focalY);
      ctx.restore();

      ctx.fillStyle = theme.tint;
      ctx.fillRect(0, 0, w, h);

      const vignette = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.14, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      vignette.addColorStop(0, "rgba(8, 12, 14, 0.24)");
      vignette.addColorStop(0.65, "rgba(8, 12, 14, 0.56)");
      vignette.addColorStop(1, "rgba(6, 9, 11, 0.88)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);
    }

    if (theme.layout === "centered") {
      const cone = ctx.createRadialGradient(w * 0.5, size.safeTop * 0.4, 30, w * 0.5, h * 0.32, w * 0.85);
      cone.addColorStop(0, theme.glowPrimary);
      cone.addColorStop(0.55, theme.glowSecondary);
      cone.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = cone;
      ctx.fillRect(0, 0, w, h);
    } else if (theme.layout === "rail") {
      const g1 = ctx.createRadialGradient(w * 0.82, h * 0.18, 30, w * 0.75, h * 0.22, w * 0.78);
      g1.addColorStop(0, theme.glowPrimary);
      g1.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, h);

      const g2 = ctx.createRadialGradient(w * 0.14, h * 0.84, 20, w * 0.18, h * 0.82, w * 0.6);
      g2.addColorStop(0, theme.glowSecondary);
      g2.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);
    } else {
      const diag = ctx.createLinearGradient(0, 0, w, h);
      diag.addColorStop(0, theme.glowPrimary);
      diag.addColorStop(0.45, "rgba(0, 0, 0, 0)");
      diag.addColorStop(1, theme.glowSecondary);
      ctx.fillStyle = diag;
      ctx.fillRect(0, 0, w, h);
    }

    const pattern = ctx.createPattern(getGrainTile(), "repeat");
    if (pattern) {
      ctx.save();
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  function drawFrameChrome(ctx, size, theme) {
    const w = size.width;
    const h = size.height;
    const padX = size.padX;

    if (theme.layout === "centered") {
      const insetX = Math.round(padX * 0.56);
      const insetTop = Math.max(46, size.safeTop - 52);
      const insetBottom = Math.max(46, size.safeBottom - 52);
      ctx.strokeStyle = theme.accentSoft;
      ctx.lineWidth = 2;
      ctx.strokeRect(insetX, insetTop, w - insetX * 2, h - insetTop - insetBottom);
    } else if (theme.layout === "cinema") {
      ctx.fillStyle = theme.accentSoft;
      ctx.fillRect(padX, size.safeTop - 22, w - padX * 2, 2);
      ctx.fillRect(padX, h - size.safeBottom + 22, w - padX * 2, 2);
    }
  }

  function getFooterMetrics(size, theme, slideInfo) {
    const compact = size.height <= 1100;
    const centered = theme.layout === "centered";
    const isIntermediate = !!(slideInfo && slideInfo.total > 1 && slideInfo.index < slideInfo.total - 1);
    if (isIntermediate) {
      return { logoSize: 0, reserve: centered ? 136 : 114 };
    }
    const logoSize = centered ? (compact ? 114 : 132) : (compact ? 116 : 130);
    const extraDots = (slideInfo && slideInfo.total > 1 && centered) ? 26 : 0;
    const reserve = (centered ? (logoSize + 116) : (logoSize + 88)) + extraDots;
    return { logoSize: logoSize, reserve: reserve };
  }

  function drawProgressDots(ctx, x, y, count, activeIndex, theme, align) {
    const r = 5;
    const gap = 18;
    const totalW = (count - 1) * gap + r * 2;
    let startX = x;
    if (align === "center") startX = x - totalW / 2 + r;
    else if (align === "right") startX = x - totalW + r;
    else startX = x + r;

    ctx.save();
    for (let i = 0; i < count; i += 1) {
      const cx = startX + i * gap;
      ctx.beginPath();
      ctx.arc(cx, y, i === activeIndex ? r + 1.5 : r, 0, Math.PI * 2);
      ctx.fillStyle = i === activeIndex ? theme.accent : theme.accentSoft;
      ctx.fill();
    }
    ctx.restore();
    return totalW;
  }

  function drawLogo(ctx, logoImg, x, y, size) {
    if (!logoImg) return;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.58)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    ctx.drawImage(logoImg, x, y, size, size);
    ctx.restore();
  }

  function drawFooter(ctx, size, theme, author, logoImg, slideInfo) {
    const w = size.width;
    const h = size.height;
    const padX = size.padX;
    const footerBottom = h - size.safeBottom;
    const centered = theme.layout === "centered";
    const isCarousel = !!(slideInfo && slideInfo.total > 1);
    const isIntermediate = isCarousel && slideInfo.index < slideInfo.total - 1;
    const metrics = getFooterMetrics(size, theme, slideInfo);
    const logoSize = metrics.logoSize;

    if (isIntermediate) {
      const counter = (slideInfo.index + 1) + " / " + slideInfo.total;
      if (centered) {
        drawProgressDots(ctx, w / 2, footerBottom - 96, slideInfo.total, slideInfo.index, theme, "center");
        ctx.textAlign = "center";
        ctx.fillStyle = theme.accent;
        ctx.font = "600 24px Outfit, sans-serif";
        ctx.fillText("SWIPE  →", w / 2, footerBottom - 46);
        ctx.fillStyle = theme.dim;
        ctx.font = "500 21px Outfit, sans-serif";
        ctx.fillText("Between Auditions  ·  " + counter, w / 2, footerBottom - 8);
        ctx.textAlign = "left";
        return;
      }

      const ruleY = footerBottom - 70;
      ctx.fillStyle = theme.accentSoft;
      ctx.fillRect(padX, ruleY, w - padX * 2, 1.5);

      const rowY = footerBottom - 20;
      const dotsW = drawProgressDots(ctx, padX, rowY - 8, slideInfo.total, slideInfo.index, theme, "left");
      ctx.textAlign = "left";
      ctx.fillStyle = theme.dim;
      ctx.font = "500 21px Outfit, sans-serif";
      ctx.fillText("Between Auditions  ·  " + counter, padX + dotsW + 22, rowY);

      ctx.textAlign = "right";
      ctx.fillStyle = theme.accent;
      ctx.font = "600 23px Outfit, sans-serif";
      ctx.fillText("SWIPE  →", w - padX, rowY);
      ctx.textAlign = "left";
      return;
    }

    if (centered) {
      const captionY = footerBottom - 4;
      const logoBottom = captionY - 22;
      const logoTop = logoBottom - logoSize;
      const authorY = logoTop - 12;
      const ruleY = authorY - 46;

      if (isCarousel) {
        drawProgressDots(ctx, w / 2, ruleY - 24, slideInfo.total, slideInfo.index, theme, "center");
      }

      ctx.fillStyle = theme.accentSoft;
      ctx.fillRect(w / 2 - 44, ruleY, 88, 2);

      ctx.textAlign = "center";
      ctx.fillStyle = theme.accent;
      ctx.font = "600 30px Outfit, sans-serif";
      ctx.fillText(author, w / 2, authorY);

      if (logoImg) {
        drawLogo(ctx, logoImg, Math.round((w - logoSize) / 2), logoTop, logoSize);
      }

      ctx.fillStyle = theme.dim;
      ctx.font = "500 22px Outfit, sans-serif";
      ctx.fillText("Between Auditions  ·  auditiontracker.co.uk", w / 2, captionY);
      ctx.textAlign = "left";
      return;
    }

    const logoTop = footerBottom - logoSize + 8;
    const logoCenterY = logoTop + logoSize * 0.5;
    const ruleY = logoTop - 6;
    const authorY = ruleY - 24;

    ctx.textAlign = "left";
    ctx.fillStyle = theme.accent;
    ctx.font = "600 30px Outfit, sans-serif";
    ctx.fillText(author, padX, authorY);

    if (isCarousel) {
      drawProgressDots(ctx, w - padX, authorY - 10, slideInfo.total, slideInfo.index, theme, "right");
    }

    ctx.fillStyle = theme.accentSoft;
    ctx.fillRect(padX, ruleY, w - padX * 2, 1.5);

    let textX = padX;
    if (logoImg) {
      // Shift left slightly to compensate for transparent margin around at-logo.png
      const logoX = padX - Math.round(logoSize * 0.08);
      drawLogo(ctx, logoImg, logoX, logoTop, logoSize);
      const dividerX = logoX + logoSize + 6;
      ctx.fillStyle = theme.accentSoft;
      ctx.fillRect(dividerX, Math.round(logoCenterY - 22), 1.5, 44);
      textX = dividerX + 22;
    }

    ctx.fillStyle = theme.text;
    ctx.font = "600 25px Outfit, sans-serif";
    ctx.fillText("Between Auditions", textX, Math.round(logoCenterY - 4));

    ctx.fillStyle = theme.dim;
    ctx.font = "400 21px Outfit, sans-serif";
    ctx.fillText("auditiontracker.co.uk", textX, Math.round(logoCenterY + 24));
  }

  async function draw(canvas, story, options) {
    const opts = options || {};
    const sizeKey = SIZES[opts.size] ? opts.size : "story";
    const size = SIZES[sizeKey];
    const theme = TEMPLATES[opts.template] || TEMPLATES.gold;
    const backdropDef = BACKDROPS[opts.backdrop] || BACKDROPS.minimal;
    const backdropSrc = sizeKey === "story" ? backdropDef.story : backdropDef.wide;

    const loaded = await Promise.all([
      document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve(),
      loadImage(backdropSrc),
      loadImage(LOGO_SRC)
    ]);
    const backdropImg = loaded[1];
    const logoImg = loaded[2];

    const isCarousel = opts.mode === "carousel";
    const slides = isCarousel ? planSlides(story, opts) : [String((story && story.text) || "").trim()];
    const totalSlides = slides.length;
    const slideIndex = Math.max(0, Math.min(totalSlides - 1, Number(opts.slideIndex) || 0));
    const slideText = slides[slideIndex] || "";
    const slideInfo = { index: slideIndex, total: totalSlides };

    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");

    drawBackdrop(ctx, size, theme, backdropImg, backdropDef);
    drawFrameChrome(ctx, size, theme);

    const w = size.width;
    const h = size.height;
    const padX = size.padX;
    const centered = theme.layout === "centered";
    const hasRail = theme.layout === "rail";

    // Header
    ctx.save();
    ctx.textBaseline = "alphabetic";
    if (centered) {
      ctx.textAlign = "center";
      ctx.fillStyle = theme.accent;
      ctx.fillRect(w / 2 - 36, size.safeTop, 72, 4);
      ctx.font = "600 24px Outfit, sans-serif";
      ctx.fillText("EVERY ACTOR HAS A STORY", w / 2, size.safeTop + 50);
    } else {
      ctx.textAlign = "left";
      ctx.fillStyle = theme.accent;
      ctx.fillRect(padX, size.safeTop, 76, 4);
      ctx.font = "600 24px Outfit, sans-serif";
      ctx.fillText("BETWEEN AUDITIONS  ·  EVERY ACTOR HAS A STORY", padX, size.safeTop + 48);
    }
    ctx.restore();

    // Story text area bounded strictly between header and footer safe zones
    const textLeft = hasRail ? padX + 38 : padX;
    const textMaxW = hasRail ? (w - padX * 2 - 38) : (w - padX * 2);
    const contentTop = size.safeTop + (hasRail ? 115 : (slideIndex === 0 ? 150 : 108));
    const footerMetrics = getFooterMetrics(size, theme, slideInfo);
    const footerTop = h - size.safeBottom - footerMetrics.reserve;
    const availableH = Math.max(240, footerTop - contentTop);

    const fitSize = totalSlides > 1
      ? Object.assign({}, size, { maxFont: Math.min(size.maxFont, size.carouselFont + 8) })
      : size;
    const fit = fitStoryLines(ctx, slideText, textMaxW, availableH, fitSize);
    const blockH = fit.lines.length * fit.lineHeight + (fit.truncated ? 52 : 0);
    const startY = contentTop + Math.max(0, (availableH - blockH) / 2) + fit.fontSize * 0.85;

    // Decorative quote mark (opening slide only) or rail accent
    ctx.save();
    if (hasRail) {
      const railTop = startY - fit.fontSize * 0.85;
      const railH = Math.max(90, fit.lines.length * fit.lineHeight - fit.fontSize * 0.15);
      const railGrad = ctx.createLinearGradient(0, railTop, 0, railTop + railH);
      railGrad.addColorStop(0, theme.accent);
      railGrad.addColorStop(1, theme.accentSoft);
      ctx.fillStyle = railGrad;
      ctx.fillRect(padX, railTop, 5, railH);
    } else if (slideIndex === 0) {
      const firstLineTop = startY - fit.fontSize * 0.85;
      const quoteClearance = firstLineTop - (size.safeTop + 68);
      if (quoteClearance >= 72) {
        const quoteSize = Math.min(148, Math.max(96, Math.round(quoteClearance * 1.15)));
        ctx.fillStyle = theme.accentSoft;
        ctx.font = "600 " + quoteSize + "px Fraunces, Georgia, serif";
        ctx.textAlign = centered ? "center" : "left";
        const quoteY = Math.max(size.safeTop + 72 + quoteSize * 0.72, firstLineTop + quoteSize * 0.22);
        ctx.fillText("“", centered ? w / 2 : padX - 6, quoteY);
      }
    }
    ctx.restore();

    // Story text
    ctx.save();
    ctx.fillStyle = theme.text;
    ctx.font = "500 " + fit.fontSize + "px Fraunces, Georgia, serif";
    ctx.textAlign = centered ? "center" : "left";
    ctx.shadowColor = "rgba(5, 8, 10, 0.72)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;

    let y = startY;
    const drawX = centered ? w / 2 : textLeft;
    fit.lines.forEach(function (line) {
      if (line) ctx.fillText(line, drawX, y);
      y += fit.lineHeight;
    });

    if (fit.truncated) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = theme.dim;
      ctx.font = "500 24px Outfit, sans-serif";
      ctx.fillText("Read the full story on Between Auditions", drawX, y + 22);
    }
    ctx.restore();

    const author = formatAttribution(story, opts);
    drawFooter(ctx, size, theme, author, logoImg, slideInfo);
    return slideInfo;
  }

  function toBlob(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error("artwork failed"));
      }, "image/png");
    });
  }

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  async function renderBlob(story, options) {
    const canvas = document.createElement("canvas");
    await draw(canvas, story, options);
    return toBlob(canvas);
  }

  async function renderAllBlobs(story, options) {
    const opts = options || {};
    const slides = opts.mode === "carousel" ? planSlides(story, opts) : [String((story && story.text) || "").trim()];
    const blobs = [];
    const canvas = document.createElement("canvas");
    for (let i = 0; i < slides.length; i += 1) {
      await draw(canvas, story, Object.assign({}, opts, { slideIndex: i }));
      blobs.push(await toBlob(canvas));
    }
    return blobs;
  }

  root.ATArtwork = {
    SIZES: SIZES,
    TEMPLATES: TEMPLATES,
    BACKDROPS: BACKDROPS,
    planSlides: planSlides,
    draw: draw,
    renderBlob: renderBlob,
    renderAllBlobs: renderAllBlobs,
    download: download
  };
})(window);
