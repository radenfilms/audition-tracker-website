(function () {
  const root = document.querySelector("[data-living-wall]");
  if (!root) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobileMq = window.matchMedia("(max-width: 900px)");
  const stage = root.querySelector("[data-wall-stage]");
  const input = root.querySelector("[data-wall-input]");
  const draft = root.querySelector("[data-wall-draft]");
  const draftText = root.querySelector("[data-wall-draft-text]");
  const shareBtn = root.querySelector("[data-wall-share]");
  const confirmForm = root.querySelector("[data-wall-confirm]");
  const thanks = root.querySelector("[data-wall-thanks]");
  const errorBoxes = Array.prototype.slice.call(root.querySelectorAll("[data-wall-error]"));
  const motionBtn = root.querySelector("[data-wall-motion]");
  const reader = document.getElementById("wall-reader");
  const DRAFT_KEY = "at-living-draft";
  const SEEN_KEY = "at-living-seen";
  const PUBLISHED_KEY = "at-living-published";
  const LANGUAGE_MESSAGE = "Please rewrite your story without cursing or offensive language.";

  const state = {
    config: { termsVersion: "2026-12-23", submitEndpoint: "", stories: [] },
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
    apiLive: false
  };

  function track(name) {
    if (typeof window.gtag === "function") window.gtag("event", name);
  }

  function publicStory(story) {
    return story && story.status === "approved" && story.text;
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
    const stories = localPublished().filter(function (item) { return item.id !== story.id; });
    stories.unshift(story);
    localStorage.setItem(PUBLISHED_KEY, JSON.stringify(stories.slice(0, 40)));
  }

  function mergeStories(base) {
    const seen = {};
    const merged = [];
    (base || []).concat(localPublished()).forEach(function (story) {
      if (!publicStory(story) || seen[story.id]) return;
      seen[story.id] = true;
      merged.push(story);
    });
    return merged;
  }

  function seenIds() {
    try { return JSON.parse(sessionStorage.getItem(SEEN_KEY) || "[]"); }
    catch (err) { return []; }
  }

  function remember(id) {
    const seen = seenIds();
    if (seen.indexOf(id) === -1) seen.push(id);
    sessionStorage.setItem(SEEN_KEY, JSON.stringify(seen.slice(-80)));
  }

  function cardLimit() {
    if (!mobileMq.matches) return 8;
    return window.innerHeight < 740 ? 2 : 3;
  }

  function rotateDelay() {
    return mobileMq.matches ? 8000 : 16000;
  }

  function coreBox() {
    const box = root.querySelector("[data-wall-core]").getBoundingClientRect();
    const rootBox = root.getBoundingClientRect();
    return {
      left: box.left - rootBox.left - 16,
      right: box.right - rootBox.left + 16,
      top: box.top - rootBox.top - 10,
      bottom: Math.min(box.bottom - rootBox.top + 8, rootBox.height - 8)
    };
  }

  function overlapsCore(x, y, w, h, core) {
    return x < core.right && x + w > core.left && y < core.bottom && y + h > core.top;
  }

  function keepOutOfCore(x, y, w, h, width, height) {
    const core = coreBox();
    if (!overlapsCore(x, y, w, h, core)) return { x: x, y: y };
    const spots = [
      { x: core.left - w - 12, y: y },
      { x: core.right + 12, y: y },
      { x: x, y: core.top - h - 12 },
      { x: x, y: core.bottom + 12 }
    ];
    let best = null;
    spots.forEach(function (spot) {
      const nx = Math.max(14, Math.min(width - w - 14, spot.x));
      const ny = Math.max(72, Math.min(height - h - 52, spot.y));
      if (overlapsCore(nx, ny, w, h, core)) return;
      const dist = Math.hypot(nx - x, ny - y);
      if (!best || dist < best.dist) best = { x: nx, y: ny, dist: dist };
    });
    return best || { x: Math.max(14, core.left - w - 12), y: Math.max(72, core.top - h - 12) };
  }

  function separateFromCore(card, w, h, width, height) {
    const core = coreBox();
    let guard = 0;
    while (overlapsCore(card.anchorX, card.anchorY, w, h, core) && guard < 24) {
      const cx = card.anchorX + w / 2;
      const cy = card.anchorY + h / 2;
      const dx = cx - width / 2;
      const dy = cy - height / 2;
      const length = Math.hypot(dx, dy) || 1;
      card.anchorX += (dx / length) * 10;
      card.anchorY += (dy / length) * 10;
      guard += 1;
    }
    card.anchorX = Math.max(12, Math.min(width - w - 16, card.anchorX));
    card.anchorY = Math.max(78, Math.min(height - h - 22, card.anchorY));
  }

  function weight(story, genuineCount) {
    let value = story.featured ? 3 : 1;
    if (genuineCount > 0 && story.illustrative) value *= 0.35;
    if (seenIds().indexOf(story.id) !== -1) value *= 0.25;
    const length = (story.text || "").length;
    value *= length < 90 || length > 220 ? 0.85 : 1.15;
    return value;
  }

  function pickStories(exclude) {
    const approved = state.config.stories.filter(publicStory);
    const genuineCount = approved.filter(function (story) { return !story.illustrative; }).length;
    const available = approved.filter(function (story) { return exclude.indexOf(story.id) === -1; });
    const chosen = [];
    const pool = available.slice();
    while (chosen.length < cardLimit() && pool.length) {
      const total = pool.reduce(function (sum, story) { return sum + weight(story, genuineCount); }, 0);
      let ticket = Math.random() * total;
      let index = 0;
      for (; index < pool.length; index += 1) {
        ticket -= weight(pool[index], genuineCount);
        if (ticket <= 0) break;
      }
      const picked = pool.splice(Math.min(index, pool.length - 1), 1)[0];
      chosen.push(picked);
      remember(picked.id);
    }
    return chosen;
  }

  function placeCard(card, index) {
    const width = root.clientWidth;
    const height = mobileMq.matches ? root.clientHeight : Math.min(root.clientHeight, window.innerHeight);
    const w = card.el.offsetWidth || 180;
    const h = card.el.offsetHeight || 90;
    const total = cardLimit();
    const angle = -Math.PI / 2 + (index / total) * Math.PI * 2 + 0.22;
    const ring = 0.33 + (index % 3) * 0.035;
    const cx = width / 2 + Math.cos(angle) * width * ring;
    const cy = height / 2 + Math.sin(angle) * height * (ring + 0.02);
    card.slot = index;
    if (mobileMq.matches) {
      card.anchorX = 0;
      card.anchorY = 0;
      card.el.style.transform = "none";
      return;
    } else {
      card.anchorX = cx - w / 2;
      card.anchorY = cy - h / 2;
      separateFromCore(card, w, h, width, height);
      card.anchorX = Math.max(18, Math.min(width - w - 18, card.anchorX));
      card.anchorY = Math.max(84, Math.min(height - h - 28, card.anchorY));
    }
    card.x = card.anchorX;
    card.y = card.anchorY;
    card.attractX = card.attractX || 0;
    card.attractY = card.attractY || 0;
    const cardMid = card.anchorX + w / 2;
    card.el.classList.toggle("tail-right", cardMid < width / 2);
    card.el.classList.toggle("tail-left", cardMid >= width / 2);
  }

  function renderCard(story, index, total) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "wall-card";
    button.dataset.accent = story.accent || "gold";
    button.dataset.storyId = story.id;
    const depth = index % 3;
    if (depth === 0) button.classList.add("is-near");
    if (depth === 2) button.classList.add("is-far");
    button.innerHTML = "<p></p><span class=\"wall-credit\"></span>";
    button.querySelector("p").textContent = wallText(story);
    button.querySelector(".wall-credit").textContent = creditFor(story);
    button.setAttribute("aria-label", "Read the full story");
    stage.appendChild(button);

    const card = {
      el: button,
      story: story,
      seed: Math.random() * Math.PI * 2,
      x: 0,
      y: 0,
      vx: (Math.random() - 0.5) * (mobileMq.matches ? 6 : 10),
      vy: (Math.random() - 0.5) * (mobileMq.matches ? 5 : 8),
      rot: (Math.random() - 0.5) * 6,
      spin: (Math.random() - 0.5) * 0.08,
      depth: depth === 0 ? 1 : depth === 1 ? 0.72 : 0.48,
      held: false
    };
    placeCard(card, index);
    button.addEventListener("mouseenter", function () { card.held = true; button.classList.add("is-held"); });
    button.addEventListener("mouseleave", function () { card.held = false; button.classList.remove("is-held"); });
    button.addEventListener("focus", function () { card.held = true; });
    button.addEventListener("blur", function () { card.held = false; });
    button.addEventListener("click", function () { openReader(card.story); });
    state.cards.push(card);
  }

  function rebuildWall() {
    stage.querySelectorAll(".wall-card").forEach(function (card) { card.remove(); });
    state.cards = [];
    const stories = pickStories([]);
    stories.forEach(function (story, index) { renderCard(story, index, stories.length); });
  }

  function draw(now) {
    const dt = Math.min(0.05, (now - state.lastFrame) / 1000 || 0.016);
    state.lastFrame = now;
    const moving = !state.paused && state.inView && !state.reading && !document.hidden;
    const width = root.clientWidth;
    const height = mobileMq.matches ? root.clientHeight : Math.min(root.clientHeight, window.innerHeight);
    const outward = state.scrollProgress;
    const confirming = root.classList.contains("is-confirming");
    let targetDriftX = 0;
    let targetDriftY = 0;
    if (!mobileMq.matches && state.pointerActive && !confirming) {
      targetDriftX = (state.pointerX / Math.max(width, 1) - 0.5) * 16;
      targetDriftY = (state.pointerY / Math.max(height, 1) - 0.5) * 12;
    }
    state.driftX += (targetDriftX - state.driftX) * 0.06;
    state.driftY += (targetDriftY - state.driftY) * 0.06;

    state.cards.forEach(function (card, index) {
      if (mobileMq.matches) {
        card.el.style.transform = "none";
        card.el.style.opacity = confirming ? "0" : "1";
        return;
      }
      const w = card.el.offsetWidth || 180;
      const h = card.el.offsetHeight || 90;
      if (card.anchorX == null) placeCard(card, index);
      const drift = moving && !card.held ? 1 : 0;
      const amp = mobileMq.matches ? 6 : 8;
      card.x = card.anchorX + Math.sin(now / 2400 + card.seed) * amp * drift * card.depth;
      card.y = card.anchorY + Math.cos(now / 2800 + card.seed) * amp * 0.8 * drift * card.depth;
      if (moving && !card.held) card.rot += card.spin * dt * 4;
      card.x = Math.max(12, Math.min(width - w - 12, card.x));
      card.y = Math.max(72, Math.min(height - h - 14, card.y));
      let targetAttractX = 0;
      let targetAttractY = 0;
      if (!mobileMq.matches && state.pointerActive && !card.held && !confirming) {
        const cx = card.x + w / 2;
        const cy = card.y + h / 2;
        const dx = state.pointerX - cx;
        const dy = state.pointerY - cy;
        const dist = Math.hypot(dx, dy);
        const reach = 280;
        if (dist < reach && dist > 8) {
          const pull = (1 - dist / reach) * 22 * card.depth;
          targetAttractX = (dx / dist) * pull;
          targetAttractY = (dy / dist) * pull;
        }
      }
      card.attractX += (targetAttractX - (card.attractX || 0)) * 0.08;
      card.attractY += (targetAttractY - (card.attractY || 0)) * 0.08;
      if (overlapsCore(card.x + card.attractX, card.y + card.attractY, w, h, coreBox())) {
        card.attractX *= 0.35;
        card.attractY *= 0.35;
      }
      const pushX = (card.anchorX + w / 2 - width / 2) * outward * 0.7;
      const pushY = (card.anchorY + h / 2 - height / 2) * outward * 0.45;
      const scale = (0.9 + card.depth * 0.12) * (1 + outward * 0.12);
      const visualW = w * scale;
      const fade = confirming ? 0 : 1;
      card.el.style.opacity = String(Math.max(0, 1 - outward * 1.15) * (card.depth < 0.6 ? 0.78 : 1) * fade);
      const driftX = mobileMq.matches ? 0 : state.driftX * card.depth;
      const driftY = mobileMq.matches ? 0 : state.driftY * card.depth;
      let drawX = Math.max(14, Math.min(width - w - 14, card.x + card.attractX + driftX + pushX));
      let drawY = Math.max(70, Math.min(height - h - 52, card.y + card.attractY + driftY + pushY));
      if (!mobileMq.matches) {
        const clear = keepOutOfCore(drawX, drawY, w + 8, h + 8, width, height);
        drawX = clear.x;
        drawY = Math.min(clear.y, height - h - 52);
      }
      card.el.style.transform = "translate3d(" + drawX + "px," + drawY + "px,0) rotate(" + card.rot + "deg) scale(" + scale + ")";
    });

    if (moving && now > state.rotateAt) {
      rotateOne();
      state.rotateAt = now + rotateDelay();
    }
    window.requestAnimationFrame(draw);
  }

  function addPersonalCard(story) {
    const slotIndex = mobileMq.matches ? 0 : 6;
    const occupant = state.cards.find(function (card) { return card.slot === slotIndex; });
    if (occupant) {
      occupant.el.remove();
      state.cards = state.cards.filter(function (card) { return card !== occupant; });
    }
    renderCard(story, slotIndex, slotIndex + 1);
    const card = state.cards[state.cards.length - 1];
    card.el.classList.add("is-personal", "is-near", "is-fresh");
    card.el.querySelector(".wall-credit").textContent = "Your story";
    if (mobileMq.matches) stage.insertBefore(card.el, stage.firstChild);
    placeCard(card, slotIndex);
  }

  function rotateOne() {
    const idle = state.cards.filter(function (card) { return !card.held && !card.story.personal; });
    if (!idle.length) return;
    const used = state.cards.map(function (card) { return card.story.id; });
    const next = pickStories(used)[0];
    if (!next) return;
    const card = idle[Math.floor(Math.random() * idle.length)];
    card.el.style.opacity = "0";
    window.setTimeout(function () {
      card.story = next;
      card.el.dataset.storyId = next.id;
      card.el.dataset.accent = next.accent || "gold";
      card.el.querySelector("p").textContent = wallText(next);
      card.el.querySelector(".wall-credit").textContent = creditFor(next);
      card.el.setAttribute("aria-label", "Read the full story");
      card.el.style.opacity = "1";
      card.el.classList.add("is-fresh");
      window.setTimeout(function () { card.el.classList.remove("is-fresh"); }, 1400);
    }, 420);
  }

  function openReader(story) {
    if (!reader) return;
    state.reading = true;
    document.body.classList.add("wall-reading");
    reader.querySelector("[data-wall-reader-kicker]").textContent = story.illustrative ? "Illustrative story" : "Shared story";
    reader.querySelector("[data-wall-reader-credit]").textContent = creditFor(story);
    reader.querySelector("[data-wall-reader-text]").textContent = story.text;
    reader.querySelector("[data-wall-reader-share]").href = "/between-auditions/stories/" + encodeURIComponent(story.slug || story.id) + "/";
    if (typeof reader.showModal === "function") reader.showModal();
    else reader.setAttribute("open", "");
  }

  function closeReader() {
    state.reading = false;
    document.body.classList.remove("wall-reading");
    if (reader && reader.open) reader.close();
  }

  function growInput() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 168) + "px";
  }

  function updateDraft() {
    const text = input.value;
    const confirming = root.classList.contains("is-confirming");
    draft.hidden = !confirming || text.trim().length === 0;
    draftText.textContent = text;
    shareBtn.disabled = text.trim().length < 12 || state.submitting;
    sessionStorage.setItem(DRAFT_KEY, text);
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

  function readJson(response) {
    return response.json().catch(function () { return null; });
  }

  function submitStory(payload) {
    return fetch("/api/wall/stories", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload)
    }).then(function (response) {
      return readJson(response).then(function (data) {
        if (response.status === 404 || response.status === 405 || !data) return null;
        if (!response.ok) {
          const error = new Error((data && data.error) || "submit failed");
          error.userMessage = (data && data.error) || "Your story could not be sent. Your words are still here. Please try again.";
          throw error;
        }
        return data;
      });
    }).catch(function (error) {
      if (error && error.userMessage) throw error;
      if (!state.config.submitEndpoint) throw new Error("no endpoint");
      return fetch(state.config.submitEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          _subject: "Living wall story pending review",
          _template: "box",
          _captcha: "false",
          story: payload.story,
          firstName: payload.firstName || "(not given)",
          location: payload.location || "(not given)",
          anonymous: payload.anonymous ? "yes" : "no",
          email: payload.email || "(not given)",
          consent: "yes",
          termsVersion: payload.termsVersion,
          status: "pending"
        })
      }).then(function (response) {
        if (!response.ok) throw new Error("submit failed");
        return response.json().catch(function () { return { ok: true }; });
      });
    });
  }

  function publishedFrom(payload, result) {
    const story = result && result.story ? result.story : null;
    const anonymous = story ? !!story.anonymous : (payload.anonymous || !payload.firstName);
    return {
      id: (story && story.id) || (result && result.id) || ("local-" + Date.now()),
      text: (story && story.text) || payload.story,
      displayName: anonymous ? "" : ((story && story.displayName) || payload.firstName),
      location: anonymous ? "" : ((story && story.location) || payload.location),
      anonymous: anonymous,
      illustrative: false,
      featured: false,
      accent: (story && story.accent) || "turquoise",
      status: "pending",
      personal: true
    };
  }

  function playSubmission(payload, result) {
    root.classList.add("is-submitting");
    draft.classList.add("is-releasing");
    window.setTimeout(function () {
      confirmForm.hidden = true;
      thanks.hidden = false;
      const personal = publishedFrom(payload, result);
      personal.status = (result && result.status) || "pending";
      if (window.ATStories) window.ATStories.rememberPending(personal);
      draft.hidden = true;
      input.value = "";
      sessionStorage.removeItem(DRAFT_KEY);
      root.classList.remove("is-confirming");
      if (mobileMq.matches) root.scrollIntoView({ block: "start" });
      localStorage.setItem("at-living-last-submit", String(Date.now()));
      track("living_wall_submit");
      updateDraft();
    }, reduceMotion ? 0 : 700);
  }

  function loadStories() {
    const fromApi = fetch("/api/wall/stories").then(function (response) {
      if (!response.ok) throw new Error("no api");
      return response.json();
    }).catch(function () { return null; });

    return fromApi.then(function (apiData) {
      return fetch("assets/living-wall-stories.json").then(function (response) { return response.json(); }).then(function (fileData) {
        state.config.termsVersion = fileData.termsVersion;
        state.config.submitEndpoint = fileData.submitEndpoint;
        state.apiLive = !!(apiData && Array.isArray(apiData.stories));
        const apiStories = state.apiLive ? apiData.stories.filter(publicStory) : [];
        const fileStories = (fileData.stories || []).filter(publicStory);
        state.config.stories = mergeStories(apiStories.length ? apiStories : fileStories);
      });
    });
  }

  function refreshStories() {
    if (!state.apiLive || state.reading || state.submitting || root.classList.contains("is-confirming")) return;
    fetch("/api/wall/stories").then(function (response) {
      if (!response.ok) throw new Error("no api");
      return response.json();
    }).then(function (data) {
      const next = mergeStories((data.stories || []).filter(publicStory));
      const before = state.config.stories.map(function (story) { return story.id; }).sort().join("|");
      const after = next.map(function (story) { return story.id; }).sort().join("|");
      if (before === after) return;
      state.config.stories = next;
      rebuildWall();
    }).catch(function () {});
  }

  function bind() {
    const saved = sessionStorage.getItem(DRAFT_KEY);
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
      const language = languageProblem({ story: input.value.trim(), firstName: "", location: "" });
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
      (mobileMq.matches ? draft : confirmForm).scrollIntoView({ block: "start" });
      confirmForm.querySelector("input[name='firstName']").focus();
    });
    root.querySelector("[data-wall-back]").addEventListener("click", function () {
      confirmForm.hidden = true;
      root.classList.remove("is-confirming");
      updateScroll();
      showError("");
      updateDraft();
      if (mobileMq.matches) root.scrollIntoView({ block: "start" });
      else input.focus();
    });
    root.querySelector("[data-wall-again]").addEventListener("click", function () {
      thanks.hidden = true;
      root.classList.remove("is-submitting");
      showError("");
      updateDraft();
      input.focus();
    });

    confirmForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const payload = payloadFromForm();
      const problem = validate(payload);
      if (problem) {
        showError(problem);
        return;
      }
      state.submitting = true;
      showError("");
      submitStory(payload).then(function (result) {
        state.submitting = false;
        playSubmission(payload, result);
      }).catch(function (error) {
        state.submitting = false;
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
    }

    root.addEventListener("pointermove", function (event) {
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
      if (mobileMq.matches) {
        [root.querySelector(".wall-intro"), root.querySelector(".wall-rail-label"), root.querySelector(".wall-compose"), stage].forEach(function (part) {
          if (part) part.style.opacity = fade;
        });
      } else {
        root.querySelector("[data-wall-core]").style.opacity = fade;
      }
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
      if (state.cards.length) rebuildWall();
    }, 160);
  });

  loadStories().then(function () {
    bind();
    rebuildWall();
    state.rotateAt = performance.now() + rotateDelay();
    window.requestAnimationFrame(draw);
  }).catch(function () {
    bind();
    window.requestAnimationFrame(draw);
  });
})();
