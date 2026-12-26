(function () {
  const root = document.querySelector("[data-living-wall]");
  if (!root) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobileMq = window.matchMedia("(max-width: 900px)");
  const stage = root.querySelector("[data-wall-stage]");
  const coreEl = root.querySelector("[data-wall-core]");
  const input = root.querySelector("[data-wall-input]");
  const draft = root.querySelector("[data-wall-draft]");
  const draftText = root.querySelector("[data-wall-draft-text]");
  const shareBtn = root.querySelector("[data-wall-share]");
  const confirmForm = root.querySelector("[data-wall-confirm]");
  const thanks = root.querySelector("[data-wall-thanks]");
  const errorBoxes = Array.prototype.slice.call(root.querySelectorAll("[data-wall-error]"));
  const motionBtn = root.querySelector("[data-wall-motion]");
  const scrollCue = root.querySelector(".scroll-cue");
  const reader = document.getElementById("wall-reader");
  const DRAFT_KEY = "at-living-draft";
  const PUBLISHED_KEY = "at-living-published";
  const LANGUAGE_MESSAGE = "Please rewrite your story without cursing or offensive language.";

  const state = {
    config: { termsVersion: "2026-12-23", submitEndpoint: "https://formsubmit.co/ajax/info@auditiontracker.co.uk", stories: [] },
    cards: [],
    paused: reduceMotion,
    inView: true,
    reading: false,
    submitting: false,
    pointerX: 0,
    pointerY: 0,
    pointerActive: false,
    driftX: 0,
    driftY: 0,
    scrollProgress: 0,
    lastFrame: 0,
    rotateAt: 0,
    archiveCursor: 0,
    apiLive: false,
    lastLayoutW: 0,
    lastLayoutH: 0,
    readerStory: null
  };

  function track(name) {
    if (typeof window.gtag === "function") window.gtag("event", name);
  }

  function hashString(str) {
    let h = 2166136261;
    const text = String(str || "");
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967295;
  }

  function publicStory(story) {
    return !!(story && story.status === "approved" && story.text);
  }

  function wallStory(story) {
    return !!(story && story.text && (story.status === "approved" || story.personal));
  }

  function storyTimestamp(story) {
    const raw = story && (story.publishedAt || story.submittedAt || story.createdAt || story.updatedAt);
    if (!raw) return 0;
    const parsed = Date.parse(raw);
    return isNaN(parsed) ? 0 : parsed;
  }

  function creditFor(story) {
    if (story.personal) return "Your story";
    if (story.illustrative) return "Illustrative story";
    if (story.anonymous || !story.displayName) return "Anonymous actor";
    return story.location ? story.displayName + " · " + story.location : story.displayName;
  }

  function wallText(story) {
    return String(story.text || "").trim();
  }

  function hasBlockedLanguage(value) {
    return !!(window.ATStoryLanguage && window.ATStoryLanguage.containsBlockedLanguage(value));
  }

  function localPublished() {
    try { return JSON.parse(localStorage.getItem(PUBLISHED_KEY) || "[]"); }
    catch (err) { return []; }
  }

  function rememberPublished(story) {
    try {
      const stories = localPublished().filter(function (item) { return item.id !== story.id; });
      stories.unshift(story);
      localStorage.setItem(PUBLISHED_KEY, JSON.stringify(stories.slice(0, 40)));
    } catch (err) {}
  }

  function sessionPending() {
    if (!window.ATStories || typeof window.ATStories.pendingStory !== "function") return [];
    const pending = window.ATStories.pendingStory();
    if (!pending || !pending.text) return [];
    return [Object.assign({}, pending, { personal: true })];
  }

  function mergeStories(base, extra) {
    const seen = {};
    const merged = [];
    const sources = (extra || []).concat(localPublished(), base || []);
    sources.forEach(function (story) {
      if (!wallStory(story) || seen[story.id]) return;
      seen[story.id] = true;
      merged.push(story);
    });
    return merged;
  }

  function orderedStories() {
    return state.config.stories
      .filter(wallStory)
      .map(function (story, index) { return { story: story, index: index }; })
      .sort(function (a, b) {
        const ap = a.story.personal ? 1 : 0;
        const bp = b.story.personal ? 1 : 0;
        if (ap !== bp) return bp - ap;
        const ai = a.story.illustrative ? 1 : 0;
        const bi = b.story.illustrative ? 1 : 0;
        if (ai !== bi) return ai - bi;
        const at = storyTimestamp(a.story);
        const bt = storyTimestamp(b.story);
        if (at !== bt) return bt - at;
        return a.index - b.index;
      })
      .map(function (entry) { return entry.story; });
  }

  function cardLimit() {
    const width = root.clientWidth || window.innerWidth || 1280;
    const height = root.clientHeight || window.innerHeight || 800;
    if (mobileMq.matches) {
      return Math.min(20, Math.max(12, Math.floor((width * height) / 18500)));
    }
    return Math.min(40, Math.max(20, Math.floor((width * height) / 32000)));
  }

  function rotateDelay() {
    return mobileMq.matches ? 10000 : 14000;
  }

  function relativeBox(el, pad) {
    if (!el) return null;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return null;
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    const rootBox = root.getBoundingClientRect();
    const p = pad || 0;
    return {
      left: box.left - rootBox.left - p,
      right: box.right - rootBox.left + p,
      top: box.top - rootBox.top - p,
      bottom: box.bottom - rootBox.top + p
    };
  }

  function coreBox() {
    const padX = mobileMq.matches ? 6 : 12;
    const padY = mobileMq.matches ? 6 : 10;
    const box = coreEl.getBoundingClientRect();
    const rootBox = root.getBoundingClientRect();
    return {
      left: box.left - rootBox.left - padX,
      right: box.right - rootBox.left + padX,
      top: box.top - rootBox.top - padY,
      bottom: box.bottom - rootBox.top + padY
    };
  }

  function overlapArea(ax, ay, aw, ah, bx, by, bw, bh) {
    const ox = Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx));
    if (ox <= 0) return 0;
    const oy = Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by));
    return ox * oy;
  }

  function overlapsRect(x, y, w, h, rect) {
    if (!rect) return false;
    return x < rect.right && x + w > rect.left && y < rect.bottom && y + h > rect.top;
  }

  function rankMetrics(rank, total, viewportW) {
    const mobile = mobileMq.matches;
    const t = total <= 1 ? 0 : rank / Math.max(total - 1, 1);
    const prominence = Math.pow(1 - t, 1.35);

    if (mobile) {
      const compact = (root.clientHeight || window.innerHeight || 800) < 700;
      const fontSize = (compact ? 0.45 : 0.48) + (compact ? 0.39 : 0.46) * prominence;
      const creditSize = 0.4 + 0.14 * prominence;
      const widthPx = Math.round(Math.min(viewportW * (0.24 + 0.25 * prominence), (compact ? 84 : 92) + (compact ? 82 : 98) * prominence));
      const opacity = 0.5 + 0.5 * Math.pow(prominence, 0.75);
      const blur = prominence < 0.2 ? "blur(" + (((0.2 - prominence) / 0.2) * 0.3).toFixed(2) + "px)" : "none";
      const lines = rank === 0 && !compact ? 3 : 2;
      const zIndex = Math.round(10 + 90 * prominence);
      const depth = 0.28 + 0.72 * prominence;
      return { prominence: prominence, fontSize: fontSize, creditSize: creditSize, widthPx: widthPx, opacity: opacity, blur: blur, lines: lines, zIndex: zIndex, depth: depth };
    }

    const fontSize = 0.66 + 0.82 * prominence;
    const creditSize = 0.56 + 0.22 * prominence;
    const widthPx = Math.round(Math.min(viewportW * 0.34, 148 + 198 * prominence));
    const opacity = 0.5 + 0.5 * Math.pow(prominence, 0.75);
    const blur = prominence < 0.25 ? "blur(" + (((0.25 - prominence) / 0.25) * 0.45).toFixed(2) + "px)" : "none";
    const lines = prominence > 0.35 ? 3 : 2;
    const zIndex = Math.round(10 + 90 * prominence);
    const depth = 0.32 + 0.68 * prominence;
    return { prominence: prominence, fontSize: fontSize, creditSize: creditSize, widthPx: widthPx, opacity: opacity, blur: blur, lines: lines, zIndex: zIndex, depth: depth };
  }

  function applyRankStyle(card, rank, total, viewportW) {
    const m = rankMetrics(rank, total, viewportW);
    card.rank = rank;
    card.prominence = m.prominence;
    card.depth = m.depth;
    card.baseOpacity = m.opacity;
    card.el.style.setProperty("--card-w", m.widthPx + "px");
    card.el.style.setProperty("--card-size", m.fontSize.toFixed(3) + "rem");
    card.el.style.setProperty("--card-credit", m.creditSize.toFixed(3) + "rem");
    card.el.style.setProperty("--card-lines", String(m.lines));
    card.el.style.setProperty("--card-blur", m.blur);
    card.el.style.setProperty("--card-z", String(m.zIndex));
    card.el.classList.toggle("is-newest", rank === 0);
    card.el.classList.toggle("is-personal", !!card.story.personal);
  }

  function primeTargets(width, height, mobile) {
    if (mobile) {
      return [
        { x: width * 0.32, y: height * 0.16 },
        { x: width * 0.68, y: height * 0.76 },
        { x: width * 0.76, y: height * 0.26 },
        { x: width * 0.24, y: height * 0.69 },
        { x: width * 0.22, y: height * 0.28 },
        { x: width * 0.74, y: height * 0.87 }
      ];
    }
    return [
      { x: width * 0.20, y: height * 0.28 },
      { x: width * 0.80, y: height * 0.63 },
      { x: width * 0.80, y: height * 0.24 },
      { x: width * 0.20, y: height * 0.69 },
      { x: width * 0.50, y: height * 0.15 },
      { x: width * 0.50, y: height * 0.85 }
    ];
  }

  function layoutCards() {
    if (!state.cards.length) return;
    const width = root.clientWidth;
    const height = root.clientHeight;
    if (!width || !height) return;

    const mobile = mobileMq.matches;
    const total = state.cards.length;
    state.lastLayoutW = width;
    state.lastLayoutH = height;

    state.cards.forEach(function (card, rank) {
      applyRankStyle(card, rank, total, width);
    });

    const core = coreBox();
    const coreW = core.right - core.left;
    const coreH = core.bottom - core.top;
    const controls = [relativeBox(motionBtn, 10), relativeBox(scrollCue, 10)].filter(Boolean);
    const navEl = document.querySelector(".site-nav");
    const navH = navEl ? navEl.getBoundingClientRect().height : 68;

    const padX = mobile ? 10 : 20;
    const padTop = Math.round(navH + (mobile ? 8 : 14));
    const padBottom = mobile ? 12 : 16;
    const gap = mobile ? 6 : 12;
    const diag = Math.hypot(width, height) || 1;
    const targets = primeTargets(width, height, mobile);
    const placed = [];

    state.cards.forEach(function (card, rank) {
      const w = card.el.offsetWidth || 160;
      const h = card.el.offsetHeight || 72;
      const cardArea = Math.max(w * h, 1);
      const minX = padX;
      const maxX = Math.max(minX, width - w - padX);
      const minY = padTop;
      const maxY = Math.max(minY, height - h - padBottom);
      const spanX = maxX - minX;
      const spanY = maxY - minY;
      const cols = mobile ? 15 : 17;
      const rows = mobile ? 23 : 13;
      const jitterSeed = hashString(card.story.id + ":" + rank);
      const jitterX = (jitterSeed - 0.5) * (mobile ? 8 : 14);
      const jitterY = (hashString(card.story.id + ":y:" + rank) - 0.5) * (mobile ? 8 : 14);
      const target = rank < targets.length ? targets[rank] : null;

      const candidates = [];
      if (target) {
        candidates.push({
          x: Math.max(minX, Math.min(maxX, target.x - w / 2)),
          y: Math.max(minY, Math.min(maxY, target.y - h / 2))
        });
      }
      for (let r = 0; r < rows; r += 1) {
        const fy = rows === 1 ? 0.5 : r / (rows - 1);
        for (let c = 0; c < cols; c += 1) {
          const fx = cols === 1 ? 0.5 : c / (cols - 1);
          const cx = Math.max(minX, Math.min(maxX, minX + fx * spanX + ((r % 2 ? 0.5 : -0.5) * jitterX)));
          const cy = Math.max(minY, Math.min(maxY, minY + fy * spanY + ((c % 2 ? 0.5 : -0.5) * jitterY)));
          candidates.push({ x: cx, y: cy });
        }
      }

      let best = candidates[0];
      let bestScore = -Infinity;

      for (let k = 0; k < candidates.length; k += 1) {
        const cand = candidates[k];
        const x = cand.x;
        const y = cand.y;
        const cx = x + w / 2;
        const cy = y + h / 2;
        let score = 0;

        const coreOv = overlapArea(x, y, w, h, core.left, core.top, coreW, coreH);
        if (coreOv > 0) score -= (coreOv / cardArea) * 14000 + 2500;

        for (let u = 0; u < controls.length; u += 1) {
          const ctrl = controls[u];
          const ctrlOv = overlapArea(x, y, w, h, ctrl.left, ctrl.top, ctrl.right - ctrl.left, ctrl.bottom - ctrl.top);
          if (ctrlOv > 0) score -= (ctrlOv / cardArea) * 5000 + 900;
        }

        let minCenterDist = diag;
        for (let p = 0; p < placed.length; p += 1) {
          const other = placed[p];
          const directOv = overlapArea(x, y, w, h, other.x, other.y, other.w, other.h);
          if (directOv > 0) {
            score -= (directOv / cardArea) * (3200 + other.prominence * 2400) + 650;
          } else {
            const padOv = overlapArea(x, y, w, h, other.x - gap, other.y - gap, other.w + gap * 2, other.h + gap * 2);
            if (padOv > 0) score -= (padOv / cardArea) * 180;
          }
          const d = Math.hypot(cx - other.cx, cy - other.cy);
          if (d < minCenterDist) minCenterDist = d;
        }

        if (placed.length) {
          score += (minCenterDist / diag) * (target ? 48 : 95);
        }

        if (target) {
          const distT = Math.hypot(cx - target.x, cy - target.y);
          score -= (distT / diag) * 135;
        } else {
          // Gentle edge-to-center balance so background stories cover the whole wall naturally
          const edgeX = Math.abs(cx / width - 0.5);
          const edgeY = Math.abs(cy / height - 0.5);
          score += (edgeX + edgeY) * 14;
          score += (hashString(card.story.id + ":" + k) - 0.5) * 6;
        }

        if (score > bestScore) {
          bestScore = score;
          best = cand;
        }
      }

      card.anchorX = best.x;
      card.anchorY = best.y;
      card.x = best.x;
      card.y = best.y;
      card.attractX = 0;
      card.attractY = 0;
      card.w = w;
      card.h = h;
      placed.push({
        x: best.x,
        y: best.y,
        w: w,
        h: h,
        cx: best.x + w / 2,
        cy: best.y + h / 2,
        prominence: card.prominence
      });
    });
  }

  function createCard(story, rank, total) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "wall-card";
    button.dataset.accent = story.accent || "gold";
    button.dataset.storyId = story.id;
    button.innerHTML = "<p></p><span class=\"wall-credit\"></span>";
    button.querySelector("p").textContent = wallText(story);
    button.querySelector(".wall-credit").textContent = creditFor(story);
    button.setAttribute("aria-label", "Read the full story");
    stage.appendChild(button);

    const seed = hashString(story.id) * Math.PI * 2;
    const tilt = (hashString(story.id + ":rot") - 0.5) * (mobileMq.matches ? 2.4 : 3.6);
    const card = {
      el: button,
      story: story,
      rank: rank,
      prominence: 1,
      baseOpacity: 1,
      depth: 1,
      seed: seed,
      anchorX: 0,
      anchorY: 0,
      x: 0,
      y: 0,
      w: 180,
      h: 80,
      attractX: 0,
      attractY: 0,
      rot: tilt,
      held: false
    };

    button.addEventListener("mouseenter", function () { card.held = true; button.classList.add("is-held"); });
    button.addEventListener("mouseleave", function () { card.held = false; button.classList.remove("is-held"); });
    button.addEventListener("focus", function () { card.held = true; });
    button.addEventListener("blur", function () { card.held = false; });
    button.addEventListener("click", function () { openReader(card.story); });
    state.cards.push(card);
    return card;
  }

  function rebuildWall(highlightNewest) {
    stage.querySelectorAll(".wall-card").forEach(function (card) { card.remove(); });
    state.cards = [];
    const stories = orderedStories().slice(0, cardLimit());
    stories.forEach(function (story, rank) {
      const card = createCard(story, rank, stories.length);
      if (highlightNewest && rank === 0) {
        card.el.classList.add("is-fresh");
        window.setTimeout(function () { card.el.classList.remove("is-fresh"); }, 3200);
      }
    });
    layoutCards();
  }

  function draw(now) {
    const dt = Math.min(0.05, (now - state.lastFrame) / 1000 || 0.016);
    state.lastFrame = now;
    const moving = !state.paused && state.inView && !state.reading && !document.hidden;
    const mobile = mobileMq.matches;
    const width = root.clientWidth;
    const height = root.clientHeight;
    const outward = state.scrollProgress;
    const confirming = root.classList.contains("is-confirming");
    const core = coreBox();

    let targetDriftX = 0;
    let targetDriftY = 0;
    if (!mobile && state.pointerActive && !confirming) {
      targetDriftX = (state.pointerX / Math.max(width, 1) - 0.5) * 14;
      targetDriftY = (state.pointerY / Math.max(height, 1) - 0.5) * 10;
    }
    state.driftX += (targetDriftX - state.driftX) * 0.06;
    state.driftY += (targetDriftY - state.driftY) * 0.06;

    const navEl = document.querySelector(".site-nav");
    const minY = (navEl ? navEl.getBoundingClientRect().height : 68) + (mobile ? 4 : 8);
    const padX = mobile ? 8 : 14;
    const padBottom = mobile ? 10 : 14;

    state.cards.forEach(function (card) {
      const w = card.w || card.el.offsetWidth || 160;
      const h = card.h || card.el.offsetHeight || 72;
      const drift = moving && !card.held ? 1 : 0;
      const amp = mobile ? 3.5 : 6.5;
      const floatX = Math.sin(now / 2600 + card.seed) * amp * drift * card.depth;
      const floatY = Math.cos(now / 3100 + card.seed) * amp * 0.8 * drift * card.depth;

      let targetAttractX = 0;
      let targetAttractY = 0;
      if (!mobile && state.pointerActive && !card.held && !confirming) {
        const cx = card.anchorX + floatX + w / 2;
        const cy = card.anchorY + floatY + h / 2;
        const dx = state.pointerX - cx;
        const dy = state.pointerY - cy;
        const dist = Math.hypot(dx, dy);
        const reach = 260;
        if (dist < reach && dist > 8) {
          const pull = (1 - dist / reach) * 18 * card.depth;
          targetAttractX = (dx / dist) * pull;
          targetAttractY = (dy / dist) * pull;
        }
      }
      card.attractX += (targetAttractX - card.attractX) * 0.08;
      card.attractY += (targetAttractY - card.attractY) * 0.08;

      const driftX = mobile ? 0 : state.driftX * card.depth;
      const driftY = mobile ? 0 : state.driftY * card.depth;
      const pushX = (card.anchorX + w / 2 - width / 2) * outward * 0.65;
      const pushY = (card.anchorY + h / 2 - height / 2) * outward * 0.45;

      let offsetX = floatX + card.attractX + driftX;
      let offsetY = floatY + card.attractY + driftY;

      // Never allow floating or cursor drift to enter the center compose area
      if (overlapsRect(card.anchorX + offsetX, card.anchorY + offsetY, w, h, core)) {
        offsetX = floatX * 0.25;
        offsetY = floatY * 0.25;
        if (overlapsRect(card.anchorX + offsetX, card.anchorY + offsetY, w, h, core)) {
          offsetX = 0;
          offsetY = 0;
        }
      }

      const drawX = Math.max(padX, Math.min(width - w - padX, card.anchorX + offsetX + pushX));
      const drawY = Math.max(minY, Math.min(height - h - padBottom, card.anchorY + offsetY + pushY));
      const scale = 1 + outward * 0.1;
      const fade = confirming ? 0 : 1;
      const opacity = card.held ? 1 : Math.max(0, 1 - outward * 1.15) * card.baseOpacity * fade;

      card.el.style.opacity = opacity.toFixed(3);
      card.el.style.transform = "translate3d(" + drawX.toFixed(1) + "px," + drawY.toFixed(1) + "px,0) rotate(" + card.rot.toFixed(2) + "deg) scale(" + scale.toFixed(3) + ")";
    });

    if (moving && now > state.rotateAt) {
      rotateArchive();
      state.rotateAt = now + rotateDelay();
    }
    window.requestAnimationFrame(draw);
  }

  function addPersonalCard(story) {
    const existing = state.config.stories.filter(function (item) { return item.id !== story.id; });
    state.config.stories = [story].concat(existing);
    rebuildWall(true);
  }

  function rotateArchive() {
    const all = orderedStories();
    if (all.length <= state.cards.length) return;
    // Keep the newest foreground half locked; cycle older stories through the back half
    const lockedCount = Math.ceil(state.cards.length * 0.5);
    const backCards = state.cards.slice(lockedCount).filter(function (card) {
      return !card.held && !card.story.personal;
    });
    if (!backCards.length) return;
    const used = state.cards.map(function (card) { return card.story.id; });
    const unseen = all.filter(function (story) { return used.indexOf(story.id) === -1; });
    if (!unseen.length) return;
    const next = unseen[state.archiveCursor % unseen.length];
    state.archiveCursor += 1;
    const card = backCards[Math.floor(Math.random() * backCards.length)];
    card.el.style.opacity = "0";
    window.setTimeout(function () {
      card.story = next;
      card.el.dataset.storyId = next.id;
      card.el.dataset.accent = next.accent || "gold";
      card.el.querySelector("p").textContent = wallText(next);
      card.el.querySelector(".wall-credit").textContent = creditFor(next);
      card.el.classList.add("is-fresh");
      window.setTimeout(function () { card.el.classList.remove("is-fresh"); }, 1400);
    }, 420);
  }

  function renderReaderContent(story) {
    if (!reader || !story) return;
    state.readerStory = story;
    const kicker = story.personal
      ? "Your story"
      : (story.illustrative ? "Illustrative story" : "Shared story");
    reader.querySelector("[data-wall-reader-kicker]").textContent = kicker;
    reader.querySelector("[data-wall-reader-credit]").textContent = creditFor(story);
    reader.querySelector("[data-wall-reader-text]").textContent = story.text;
    const shareLink = reader.querySelector("[data-wall-reader-share]");
    const editBtn = reader.querySelector("[data-wall-reader-edit]");
    const deleteBtn = reader.querySelector("[data-wall-reader-delete]");
    const removeLink = reader.querySelector("[data-wall-reader-remove]");
    const editForm = reader.querySelector("[data-wall-reader-edit-form]");
    const deleteConfirm = reader.querySelector("[data-wall-reader-delete-confirm]");
    const textEl = reader.querySelector("[data-wall-reader-text]");
    const actionsEl = reader.querySelector("[data-wall-reader-actions]");

    const isOwn = !!(story.personal || (window.ATStories && window.ATStories.isOwnStory(story)));
    const targetPath = (window.ATStories && typeof window.ATStories.storyPath === "function")
      ? window.ATStories.storyPath(story)
      : ("/between-auditions/stories/" + encodeURIComponent(story.slug || story.id) + "/");
    if (isOwn && story.localOnly) {
      shareLink.href = "/between-auditions/stories/?preview=1&id=" + encodeURIComponent(story.id);
      shareLink.textContent = "Create story artwork";
    } else if (isOwn) {
      shareLink.href = targetPath;
      shareLink.textContent = "Open & create artwork";
    } else {
      shareLink.href = targetPath;
      shareLink.textContent = "Read story";
    }
    if (editBtn) editBtn.hidden = !isOwn;
    if (deleteBtn) deleteBtn.hidden = !isOwn;
    if (removeLink) removeLink.hidden = isOwn;
    if (textEl) textEl.hidden = false;
    if (actionsEl) actionsEl.hidden = false;
    if (editForm) editForm.hidden = true;
    if (deleteConfirm) deleteConfirm.hidden = true;
  }

  function openReader(story) {
    if (!reader) return;
    state.reading = true;
    document.body.classList.add("wall-reading");
    renderReaderContent(story);
    if (typeof reader.showModal === "function") reader.showModal();
    else reader.setAttribute("open", "");
  }

  function closeReader() {
    state.reading = false;
    state.readerStory = null;
    document.body.classList.remove("wall-reading");
    if (reader && reader.open) reader.close();
  }

  function growInput() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, mobileMq.matches ? 88 : 120) + "px";
  }

  function updateDraft() {
    const text = input.value;
    const confirming = root.classList.contains("is-confirming");
    draft.hidden = !confirming || text.trim().length === 0;
    draftText.textContent = text;
    shareBtn.disabled = text.trim().length === 0 || state.submitting;
    try { sessionStorage.setItem(DRAFT_KEY, text); } catch (err) {}
    const width = Math.min(352, Math.max(220, 180 + Math.min(text.length, 180) * 0.7));
    draft.style.width = width + "px";
    growInput();
  }

  function showError(message) {
    const confirming = !confirmForm.hidden;
    errorBoxes.forEach(function (box) {
      const inForm = confirmForm.contains(box);
      const show = !!message && (confirming ? inForm : !inForm);
      box.hidden = !show;
      box.textContent = show ? message : "";
    });
  }

  function payloadFromForm() {
    const data = new FormData(confirmForm);
    return {
      story: input.value.trim(),
      firstName: String(data.get("firstName") || "").trim(),
      location: String(data.get("location") || "").trim(),
      anonymous: data.get("anonymous") === "on",
      email: String(data.get("email") || "").trim(),
      consent: data.get("consent") === "on",
      termsVersion: state.config.termsVersion,
      website: String(data.get("website") || "")
    };
  }

  function languageProblem(payload) {
    if (hasBlockedLanguage(payload.story) || hasBlockedLanguage(payload.firstName) || hasBlockedLanguage(payload.location)) {
      return LANGUAGE_MESSAGE;
    }
    return "";
  }

  function validate(payload) {
    if (payload.website) return "Please try again.";
    if (payload.story.length < 12) return "Write a little more of your story before sharing.";
    const language = languageProblem(payload);
    if (language) return language;
    if (!payload.consent) return "Please confirm permission to publish your story.";
    if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) return "Please check the email address.";
    const last = Number(localStorage.getItem("at-living-last-submit") || 0);
    if (Date.now() - last < 45000) return "Please wait a moment before sharing another story.";
    return "";
  }

  function submitStory(payload) {
    if (window.ATStories && typeof window.ATStories.submitStory === "function") {
      return window.ATStories.submitStory(payload, {
        submitEndpoint: state.config.submitEndpoint,
        subject: "Living wall published story"
      });
    }
    const id = "story-" + Date.now();
    return Promise.resolve({ ok: true, delivered: false, status: "approved", localOnly: true, id: id, slug: id });
  }

  function publishedFrom(payload, result) {
    const story = result && result.story ? result.story : null;
    const anonymous = story ? !!story.anonymous : (payload.anonymous || !payload.firstName);
    const nowIso = new Date().toISOString();
    const id = (story && story.id) || (result && result.id) || ("story-" + Date.now());
    return {
      id: id,
      slug: (story && story.slug) || (result && result.slug) || id,
      editToken: (result && result.editToken) || "",
      text: (story && story.text) || payload.story,
      displayName: anonymous ? "" : ((story && story.displayName) || payload.firstName),
      location: anonymous ? "" : ((story && story.location) || payload.location),
      anonymous: anonymous,
      illustrative: false,
      featured: false,
      accent: (story && story.accent) || "turquoise",
      status: (result && result.status) || (story && story.status) || "approved",
      localOnly: !!(result && result.localOnly),
      submittedAt: nowIso,
      publishedAt: nowIso,
      personal: true
    };
  }

  function playSubmission(payload, result) {
    root.classList.add("is-submitting");
    draft.classList.add("is-releasing");
    window.setTimeout(function () {
      confirmForm.hidden = true;
      thanks.hidden = false;
      const thanksCopy = thanks.querySelector("[data-wall-thanks-copy]");
      const mailtoLink = thanks.querySelector("[data-wall-mailto]");
      if (thanksCopy) {
        thanksCopy.textContent = (result && result.delivered === false)
          ? "Your story is live on your wall and ready for artwork. Automatic inbox copy was blocked by your browser or network — you can also email us a copy."
          : "Thank you for sharing your experience. Your story is live on the wall and you can create custom artwork for it now.";
      }
      if (mailtoLink) {
        const showMailto = !!(result && result.delivered === false && result.mailtoUrl);
        mailtoLink.hidden = !showMailto;
        if (showMailto) mailtoLink.href = result.mailtoUrl;
      }
      const personal = publishedFrom(payload, result);
      rememberPublished(personal);
      if (window.ATStories) {
        if (typeof window.ATStories.rememberAuthored === "function") window.ATStories.rememberAuthored(personal);
        else window.ATStories.rememberPending(personal);
      }
      draft.hidden = true;
      input.value = "";
      try { sessionStorage.removeItem(DRAFT_KEY); } catch (err) {}
      root.classList.remove("is-confirming");
      window.scrollTo({ top: 0, behavior: "auto" });
      state.scrollProgress = 0;
      root.classList.remove("is-leaving");
      coreEl.style.opacity = "1";
      addPersonalCard(personal);
      try { localStorage.setItem("at-living-last-submit", String(Date.now())); } catch (err) {}
      track("living_wall_submit");
      updateDraft();
    }, reduceMotion ? 0 : 700);
  }

  function loadStories() {
    const fromApi = fetch("/api/wall/stories").then(function (response) {
      if (!response.ok) throw new Error("no api");
      return response.json();
    }).catch(function () { return null; });

    const fromFile = fetch("assets/living-wall-stories.json").then(function (response) {
      return response.json();
    });

    return Promise.all([fromApi, fromFile]).then(function (results) {
      const apiData = results[0];
      const fileData = results[1] || {};
      if (fileData.termsVersion) state.config.termsVersion = fileData.termsVersion;
      if (fileData.submitEndpoint) state.config.submitEndpoint = fileData.submitEndpoint;
      state.apiLive = !!(apiData && Array.isArray(apiData.stories));
      const apiStories = state.apiLive ? apiData.stories.filter(publicStory) : [];
      const fileStories = (fileData.stories || []).filter(publicStory);
      state.config.stories = mergeStories(apiStories.length ? apiStories : fileStories, sessionPending());
    });
  }

  function refreshStories() {
    if (!state.apiLive || state.reading || state.submitting || root.classList.contains("is-confirming")) return;
    fetch("/api/wall/stories").then(function (response) {
      if (!response.ok) throw new Error("no api");
      return response.json();
    }).then(function (data) {
      const next = mergeStories((data.stories || []).filter(publicStory), sessionPending());
      const before = state.config.stories.map(function (story) { return story.id; }).join("|");
      const after = next.map(function (story) { return story.id; }).join("|");
      if (before === after) return;
      state.config.stories = next;
      rebuildWall(true);
    }).catch(function () {});
  }

  function bind() {
    let saved = "";
    try { saved = sessionStorage.getItem(DRAFT_KEY) || ""; } catch (err) {}
    if (saved) input.value = saved;
    updateDraft();

    input.addEventListener("input", function () {
      showError("");
      updateDraft();
    });
    input.addEventListener("blur", function () {
      window.setTimeout(function () { root.classList.remove("keyboard-open"); }, 180);
    });

    shareBtn.addEventListener("click", function () {
      if (shareBtn.disabled) return;
      const trimmed = input.value.trim();
      if (trimmed.length < 12) {
        showError("Write a little more of your story before sharing.");
        input.focus();
        return;
      }
      const language = languageProblem({ story: trimmed, firstName: "", location: "" });
      if (language) {
        showError(language);
        return;
      }
      confirmForm.hidden = false;
      root.classList.add("is-confirming");
      updateScroll();
      shareBtn.disabled = true;
      showError("");
      updateDraft();
      window.scrollTo({ top: 0, behavior: "smooth" });
      confirmForm.querySelector("input[name='firstName']").focus();
    });
    root.querySelector("[data-wall-back]").addEventListener("click", function () {
      confirmForm.hidden = true;
      root.classList.remove("is-confirming");
      window.scrollTo({ top: 0, behavior: "auto" });
      updateScroll();
      showError("");
      updateDraft();
      layoutCards();
      if (!mobileMq.matches) input.focus();
    });
    root.querySelector("[data-wall-again]").addEventListener("click", function () {
      thanks.hidden = true;
      root.classList.remove("is-submitting");
      showError("");
      updateDraft();
      layoutCards();
      input.focus();
    });

    const confirmSubmitBtn = confirmForm.querySelector("button[type='submit']");
    const confirmSubmitLabel = confirmSubmitBtn ? confirmSubmitBtn.textContent : "Send my story";

    confirmForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (state.submitting) return;
      const payload = payloadFromForm();
      const problem = validate(payload);
      if (problem) {
        showError(problem);
        return;
      }
      state.submitting = true;
      if (confirmSubmitBtn) {
        confirmSubmitBtn.disabled = true;
        confirmSubmitBtn.textContent = "Sending…";
      }
      showError("");
      submitStory(payload).then(function (result) {
        state.submitting = false;
        if (confirmSubmitBtn) {
          confirmSubmitBtn.disabled = false;
          confirmSubmitBtn.textContent = confirmSubmitLabel;
        }
        playSubmission(payload, result);
      }).catch(function (error) {
        state.submitting = false;
        if (confirmSubmitBtn) {
          confirmSubmitBtn.disabled = false;
          confirmSubmitBtn.textContent = confirmSubmitLabel;
        }
        updateDraft();
        showError((error && error.userMessage) || "Your story could not be sent. Your words are still here. Please try again.");
      });
    });

    motionBtn.addEventListener("click", function () {
      state.paused = !state.paused;
      motionBtn.textContent = state.paused ? "Resume motion" : "Pause motion";
      motionBtn.setAttribute("aria-pressed", state.paused ? "true" : "false");
    });
    if (state.paused) {
      motionBtn.textContent = "Resume motion";
      motionBtn.setAttribute("aria-pressed", "true");
    }

    if (reader) {
      reader.querySelector("[data-wall-reader-close]").addEventListener("click", closeReader);
      reader.addEventListener("close", closeReader);
      reader.addEventListener("cancel", closeReader);

      const editBtn = reader.querySelector("[data-wall-reader-edit]");
      const deleteBtn = reader.querySelector("[data-wall-reader-delete]");
      const editForm = reader.querySelector("[data-wall-reader-edit-form]");
      const editCancel = reader.querySelector("[data-wall-reader-edit-cancel]");
      const editError = reader.querySelector("[data-wall-reader-edit-error]");
      const deleteConfirm = reader.querySelector("[data-wall-reader-delete-confirm]");
      const deleteYes = reader.querySelector("[data-wall-reader-delete-yes]");
      const deleteCancel = reader.querySelector("[data-wall-reader-delete-cancel]");
      const deleteError = reader.querySelector("[data-wall-reader-delete-error]");
      const textEl = reader.querySelector("[data-wall-reader-text]");
      const actionsEl = reader.querySelector("[data-wall-reader-actions]");

      if (editBtn && editForm) {
        editBtn.addEventListener("click", function () {
          const current = state.readerStory;
          if (!current) return;
          editForm.elements.story.value = current.text || "";
          editForm.elements.firstName.value = current.displayName || "";
          editForm.elements.location.value = current.location || "";
          editForm.elements.anonymous.checked = !!current.anonymous || !current.displayName;
          if (editError) { editError.hidden = true; editError.textContent = ""; }
          if (deleteConfirm) deleteConfirm.hidden = true;
          if (textEl) textEl.hidden = true;
          if (actionsEl) actionsEl.hidden = true;
          editForm.hidden = false;
          editForm.elements.story.focus();
        });
      }

      if (editCancel && editForm) {
        editCancel.addEventListener("click", function () {
          editForm.hidden = true;
          if (textEl) textEl.hidden = false;
          if (actionsEl) actionsEl.hidden = false;
        });
      }

      if (editForm) {
        const saveBtn = editForm.querySelector("button[type='submit']");
        const saveLabel = saveBtn ? saveBtn.textContent : "Save changes";
        editForm.addEventListener("submit", function (event) {
          event.preventDefault();
          const current = state.readerStory;
          if (!current || !window.ATStories || typeof window.ATStories.updateStory !== "function") return;
          if (editError) { editError.hidden = true; editError.textContent = ""; }
          if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "Saving…"; }
          window.ATStories.updateStory(current, {
            text: editForm.elements.story.value,
            firstName: editForm.elements.firstName.value,
            location: editForm.elements.location.value,
            anonymous: editForm.elements.anonymous.checked
          }).then(function (updated) {
            state.config.stories = state.config.stories.map(function (item) {
              return item.id === updated.id ? updated : item;
            });
            rebuildWall(true);
            renderReaderContent(updated);
          }).catch(function (err) {
            if (editError) {
              editError.hidden = false;
              editError.textContent = (err && (err.userMessage || err.message)) || "Your story could not be saved.";
            }
          }).finally(function () {
            if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = saveLabel; }
          });
        });
      }

      if (deleteBtn && deleteConfirm) {
        deleteBtn.addEventListener("click", function () {
          if (deleteError) { deleteError.hidden = true; deleteError.textContent = ""; }
          if (editForm) editForm.hidden = true;
          deleteConfirm.hidden = false;
        });
      }

      if (deleteCancel && deleteConfirm) {
        deleteCancel.addEventListener("click", function () {
          deleteConfirm.hidden = true;
        });
      }

      if (deleteYes) {
        const delLabel = deleteYes.textContent;
        deleteYes.addEventListener("click", function () {
          const current = state.readerStory;
          if (!current || !window.ATStories || typeof window.ATStories.deleteStory !== "function") return;
          deleteYes.disabled = true;
          deleteYes.textContent = "Deleting…";
          window.ATStories.deleteStory(current).then(function () {
            state.config.stories = state.config.stories.filter(function (item) {
              return item.id !== current.id && (!current.slug || item.slug !== current.slug);
            });
            rebuildWall(false);
            closeReader();
          }).catch(function (err) {
            if (deleteError) {
              deleteError.hidden = false;
              deleteError.textContent = (err && (err.userMessage || err.message)) || "Your story could not be deleted.";
            }
          }).finally(function () {
            deleteYes.disabled = false;
            deleteYes.textContent = delLabel;
          });
        });
      }
    }

    root.addEventListener("pointermove", function (event) {
      if (event.pointerType === "touch") return;
      const box = root.getBoundingClientRect();
      state.pointerX = event.clientX - box.left;
      state.pointerY = event.clientY - box.top;
      state.pointerActive = true;
    });
    root.addEventListener("pointerleave", function () {
      state.pointerActive = false;
    });

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(function (entries) {
        state.inView = entries[0] && entries[0].isIntersecting;
      }, { threshold: 0.08 });
      observer.observe(root);
    }

    function updateScroll() {
      const box = root.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -box.top / Math.max(Math.min(box.height, window.innerHeight), 1)));
      const locked = root.classList.contains("is-confirming") || root.classList.contains("is-submitting");
      state.scrollProgress = reduceMotion || locked ? 0 : progress;
      root.classList.toggle("is-leaving", !locked && progress > 0.18);
      const fade = locked ? "1" : String(Math.max(0, 1 - progress * 1.35));
      coreEl.style.opacity = fade;
    }

    window.addEventListener("scroll", updateScroll, { passive: true });
    updateScroll();
    window.setInterval(refreshStories, 15000);

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", function () {
        if (!mobileMq.matches) return;
        const covered = window.innerHeight - window.visualViewport.height > 120;
        root.classList.toggle("keyboard-open", covered && document.activeElement === input);
        if (covered && document.activeElement === input) input.scrollIntoView({ block: "center" });
      });
    }
  }

  let resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      if (!state.cards.length || root.classList.contains("is-confirming")) return;
      const w = root.clientWidth;
      const h = root.clientHeight;
      const wChanged = Math.abs(w - state.lastLayoutW) > 16;
      const hChanged = Math.abs(h - state.lastLayoutH) > (mobileMq.matches ? 120 : 24);
      if (wChanged || hChanged) rebuildWall(false);
    }, 180);
  });

  bind();

  loadStories().then(function () {
    rebuildWall(false);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (!root.classList.contains("is-confirming")) layoutCards();
      });
    }
    state.rotateAt = performance.now() + rotateDelay();
    window.requestAnimationFrame(draw);
  }).catch(function () {
    window.requestAnimationFrame(draw);
  });
})();
