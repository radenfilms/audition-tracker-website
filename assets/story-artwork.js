(function (root) {
  const SIZES = {
    story: { width: 1080, height: 1920, label: "Instagram Story" },
    portrait: { width: 1080, height: 1350, label: "Portrait post" },
    square: { width: 1080, height: 1080, label: "Square post" }
  };

  const TEMPLATES = {
    turquoise: {
      id: "turquoise",
      name: "The Discovery",
      background: "#080C0E",
      glow: "rgba(29, 233, 182, 0.28)",
      accent: "#1DE9B6",
      text: "#F5F5F2",
      dim: "#BFC9CD"
    },
    folly: {
      id: "folly",
      name: "The Rollercoaster",
      background: "#12080C",
      glow: "rgba(255, 50, 99, 0.30)",
      accent: "#FF3263",
      text: "#F5F5F2",
      dim: "#E4C8D0"
    },
    gold: {
      id: "gold",
      name: "The Journey",
      background: "#100E0A",
      glow: "rgba(197, 164, 110, 0.30)",
      accent: "#C5A46E",
      text: "#F5F5F2",
      dim: "#D9CBB4"
    }
  };

  function wrapText(ctx, text, maxWidth) {
    const paragraphs = String(text || "").split(/\n+/);
    const lines = [];
    paragraphs.forEach(function (paragraph, index) {
      const words = paragraph.split(/\s+/).filter(Boolean);
      let line = "";
      words.forEach(function (word) {
        const next = line ? line + " " + word : word;
        if (ctx.measureText(next).width <= maxWidth) line = next;
        else {
          if (line) lines.push(line);
          line = word;
        }
      });
      if (line) lines.push(line);
      if (index < paragraphs.length - 1) lines.push("");
    });
    return lines;
  }

  function readableExcerpt(story, sizeKey) {
    const full = String(story.text || "").trim();
    const limits = { story: 420, portrait: 320, square: 220 };
    const limit = limits[sizeKey] || 280;
    if (full.length <= limit) return { text: full, truncated: false };
    const preferred = String(story.excerpt || "").trim();
    if (preferred && preferred.length <= limit) {
      return { text: preferred + "…", truncated: true };
    }
    const cut = full.slice(0, limit);
    const sentence = cut.lastIndexOf(". ");
    const space = cut.lastIndexOf(" ");
    const stop = sentence > 48 ? sentence + 1 : space;
    const text = (stop > 48 ? cut.slice(0, stop) : cut).trim();
    return { text: text + "…", truncated: true };
  }

  function draw(canvas, story, options) {
    const size = SIZES[options.size] || SIZES.story;
    const theme = TEMPLATES[options.template] || TEMPLATES.gold;
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    const excerpt = readableExcerpt(story, options.size);
    const pad = size.width * 0.1;
    const maxWidth = size.width - pad * 2;

    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, size.width, size.height);

    const glow = ctx.createRadialGradient(size.width * 0.78, size.height * 0.16, 40, size.width * 0.7, size.height * 0.2, size.width * 0.7);
    glow.addColorStop(0, theme.glow);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size.width, size.height);

    ctx.fillStyle = theme.accent;
    ctx.fillRect(pad, pad, 84, 4);

    ctx.fillStyle = theme.accent;
    ctx.font = "600 28px Outfit, sans-serif";
    ctx.fillText("EVERY ACTOR HAS A STORY", pad, pad + 64);

    const bodySize = options.size === "square" ? 48 : options.size === "portrait" ? 52 : 56;
    ctx.fillStyle = theme.text;
    ctx.font = "500 " + bodySize + "px Fraunces, Georgia, serif";
    const lines = wrapText(ctx, excerpt.text, maxWidth);
    const lineHeight = bodySize * 1.28;
    const blockHeight = lines.length * lineHeight;
    let y = Math.max(pad + 160, (size.height - blockHeight) / 2 - 20);
    lines.forEach(function (line) {
      ctx.fillText(line, pad, y);
      y += lineHeight;
    });

    if (excerpt.truncated) {
      ctx.fillStyle = theme.dim;
      ctx.font = "500 28px Outfit, sans-serif";
      ctx.fillText("Read the full story on Audition Tracker", pad, y + 28);
    }

    const author = story.illustrative
      ? "Illustrative story"
      : (story.anonymous || !story.displayName ? "Anonymous Actor" : story.displayName);
    ctx.fillStyle = theme.accent;
    ctx.font = "600 30px Outfit, sans-serif";
    ctx.fillText(author, pad, size.height - pad - 78);

    ctx.fillStyle = theme.dim;
    ctx.font = "500 24px Outfit, sans-serif";
    ctx.fillText("Audition Tracker", pad, size.height - pad - 36);
    ctx.fillText("auditiontracker.co.uk", pad, size.height - pad);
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
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const canvas = document.createElement("canvas");
    draw(canvas, story, options);
    return toBlob(canvas);
  }

  root.ATArtwork = {
    SIZES: SIZES,
    TEMPLATES: TEMPLATES,
    draw: draw,
    renderBlob: renderBlob,
    download: download
  };
})(window);
