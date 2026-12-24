(function () {
  const storiesApi = window.ATStories;
  const artwork = window.ATArtwork;
  if (!storiesApi) return;

  const page = document.body.getAttribute("data-ba-page");

  function setStatus(node, message, kind) {
    if (!node) return;
    node.hidden = !message;
    node.textContent = message || "";
    node.className = kind === "error" ? "ba-error" : kind === "success" ? "ba-success" : "ba-status";
  }

  function renderArtworkPanel(root, story, published) {
    if (!root || !artwork) return;
    root.hidden = false;
    const canvas = root.querySelector("[data-artwork-preview]");
    const state = { template: story.accent || "gold", size: "story" };
    function paint() {
      const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      ready.then(function () {
        artwork.draw(canvas, story, state);
      });
    }
    root.querySelectorAll("[data-template]").forEach(function (button) {
      button.setAttribute("aria-pressed", button.getAttribute("data-template") === state.template ? "true" : "false");
    });
    root.querySelectorAll("[data-template]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.template = button.getAttribute("data-template");
        root.querySelectorAll("[data-template]").forEach(function (item) {
          item.setAttribute("aria-pressed", item === button ? "true" : "false");
        });
        paint();
      });
    });
    root.querySelectorAll("[data-size]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.size = button.getAttribute("data-size");
        root.querySelectorAll("[data-size]").forEach(function (item) {
          item.setAttribute("aria-pressed", item === button ? "true" : "false");
        });
        paint();
      });
    });
    root.querySelector("[data-download-art]").addEventListener("click", async function () {
      const blob = await artwork.renderBlob(story, state);
      artwork.download(blob, "every-actor-has-a-story-" + state.template + "-" + state.size + ".png");
      storiesApi.track("story_artwork_download", { template: state.template, size: state.size });
    });
    const shareBtn = root.querySelector("[data-share-art]");
    shareBtn.addEventListener("click", async function () {
      const blob = await artwork.renderBlob(story, state);
      const file = new File([blob], "every-actor-has-a-story.png", { type: "image/png" });
      storiesApi.track("share_button_click", { kind: "story_artwork" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Every Actor Has a Story", text: "A story from Between Auditions." });
        return;
      }
      artwork.download(blob, file.name);
    });
    const copyBtn = root.querySelector("[data-copy-link]");
    if (copyBtn) {
      copyBtn.hidden = !published;
      copyBtn.addEventListener("click", async function () {
        await navigator.clipboard.writeText(storiesApi.storyUrl(story));
        copyBtn.textContent = "Link copied";
        storiesApi.track("share_button_click", { kind: "story_link" });
      });
    }
    const note = root.querySelector("[data-artwork-note]");
    if (note) {
      note.textContent = published
        ? "This story is published. You can download the artwork or share the story link."
        : "This story is pending review. You can download a private artwork preview. It is not public yet.";
    }
    paint();
  }

  function languageProblem(text) {
    if (window.ATStoryLanguage && window.ATStoryLanguage.containsBlockedLanguage(text)) {
      return "Please rewrite your story without cursing or offensive language.";
    }
    return "";
  }

  async function submitStory(payload) {
    const response = await fetch("/api/wall/stories", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload)
    }).catch(function () { return null; });
    if (response && response.status !== 404 && response.status !== 405) {
      const data = await response.json().catch(function () { return null; });
      if (!response.ok) throw new Error((data && data.error) || "Your story could not be sent. Your words are still here.");
      return data;
    }
    const config = await storiesApi.loadStories();
    if (!config.submitEndpoint) throw new Error("Your story could not be sent. Your words are still here.");
    const fallback = await fetch(config.submitEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        _subject: "Between Auditions story pending review",
        story: payload.story,
        firstName: payload.firstName || "(not given)",
        location: payload.location || "(not given)",
        anonymous: payload.anonymous ? "yes" : "no",
        email: payload.email || "(not given)",
        consent: "yes",
        status: "pending"
      })
    });
    if (!fallback.ok) throw new Error("Your story could not be sent. Your words are still here.");
    return { ok: true, status: "pending", id: "pending-" + Date.now() };
  }

  function bindForm(form, config) {
    if (!form) return;
    const error = form.querySelector("[data-form-error]");
    const success = document.querySelector("[data-form-success]");
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const data = new FormData(form);
      const payload = {
        story: String(data.get("story") || "").trim(),
        firstName: String(data.get("firstName") || "").trim(),
        location: String(data.get("location") || "").trim(),
        anonymous: data.get("anonymous") === "on",
        email: String(data.get("email") || "").trim(),
        consent: data.get("consent") === "on",
        termsVersion: config.termsVersion,
        website: String(data.get("website") || "")
      };
      if (payload.website) return setStatus(error, "Please try again.", "error");
      if (payload.story.length < 12) return setStatus(error, "Write a little more of your story before sharing.", "error");
      const language = languageProblem(payload.story) || languageProblem(payload.firstName) || languageProblem(payload.location);
      if (language) return setStatus(error, language, "error");
      if (!payload.consent) return setStatus(error, "Please confirm permission to publish your story.", "error");
      setStatus(error, "");
      submitStory(payload).then(function (result) {
        const pending = {
          id: result.id || "pending",
          slug: result.slug || "",
          text: payload.story,
          displayName: payload.anonymous ? "" : payload.firstName,
          location: payload.anonymous ? "" : payload.location,
          anonymous: payload.anonymous || !payload.firstName,
          accent: "turquoise",
          status: result.status || "pending"
        };
        storiesApi.rememberPending(pending);
        storiesApi.track("story_submit");
        form.reset();
        form.querySelector("[name='anonymous']").checked = true;
        setStatus(success, "Your story is pending review. It is not public yet. You can download a private artwork preview below.", "success");
        renderArtworkPanel(document.querySelector("[data-artwork-panel]"), pending, false);
        document.querySelector("[data-artwork-panel]").scrollIntoView({ block: "start" });
      }).catch(function (err) {
        setStatus(error, err.message || "Your story could not be sent. Your words are still here.", "error");
      });
    });
  }

  function renderCollection(config) {
    const week = config.storyOfTheWeek;
    const weekRoot = document.querySelector("[data-week]");
    if (week && weekRoot) {
      weekRoot.hidden = false;
      weekRoot.querySelector("[data-week-text]").textContent = storiesApi.excerpt(week, 220);
      weekRoot.querySelector("[data-week-credit]").textContent = storiesApi.credit(week);
      weekRoot.querySelector("[data-week-link]").href = storiesApi.storyPath(week);
    }
    const list = document.querySelector("[data-story-list]");
    config.stories.forEach(function (story) {
      const link = document.createElement("a");
      link.href = storiesApi.storyPath(story);
      link.innerHTML = "<span class='meta'></span><span><strong></strong><p></p></span>";
      link.querySelector(".meta").textContent = story.illustrative ? "Illustrative" : "Actor story";
      link.querySelector("strong").textContent = storiesApi.credit(story);
      link.querySelector("p").textContent = storiesApi.excerpt(story, 180);
      list.appendChild(link);
    });
    const surprise = document.querySelector("[data-surprise]");
    if (surprise) {
      surprise.addEventListener("click", function () {
        if (!config.stories.length) return;
        const story = config.stories[Math.floor(Math.random() * config.stories.length)];
        window.location.href = storiesApi.storyPath(story);
      });
    }
    bindForm(document.querySelector("[data-story-form]"), config);
    const pending = storiesApi.pendingStory();
    if (pending && new URLSearchParams(location.search).get("preview") === "1") {
      renderArtworkPanel(document.querySelector("[data-artwork-panel]"), pending, pending.status === "approved");
    }
  }

  function renderStory(config) {
    const slug = storiesApi.slugFromPath(location.pathname) || new URLSearchParams(location.search).get("slug");
    const story = storiesApi.findStory(config.stories, slug);
    const missing = document.querySelector("[data-story-missing]");
    const article = document.querySelector("[data-story-article]");
    if (!story) {
      if (missing) missing.hidden = false;
      if (article) article.hidden = true;
      document.title = "Story not available - Between Auditions";
      return;
    }
    document.title = storiesApi.credit(story) + " - Between Auditions";
    const description = document.querySelector("meta[name='description']");
    if (description) description.setAttribute("content", storiesApi.excerpt(story, 150));
    article.hidden = false;
    article.querySelector("[data-story-kicker]").textContent = story.illustrative ? "Illustrative story" : "Actor story";
    article.querySelector("[data-story-credit]").textContent = storiesApi.credit(story);
    article.querySelector("[data-story-text]").textContent = story.text;
    const locationNode = article.querySelector("[data-story-location]");
    if (locationNode) {
      locationNode.hidden = !story.location || story.anonymous;
      locationNode.textContent = story.location || "";
    }
    const others = article.querySelector("[data-other-stories]");
    config.stories.filter(function (item) { return item.id !== story.id; }).slice(0, 4).forEach(function (item) {
      const link = document.createElement("a");
      link.href = storiesApi.storyPath(item);
      link.innerHTML = "<span class='meta'></span><span><strong></strong><p></p></span>";
      link.querySelector(".meta").textContent = item.illustrative ? "Illustrative" : "Actor story";
      link.querySelector("strong").textContent = storiesApi.credit(item);
      link.querySelector("p").textContent = storiesApi.excerpt(item, 140);
      others.appendChild(link);
    });
    renderArtworkPanel(document.querySelector("[data-artwork-panel]"), story, true);
    storiesApi.track("story_view");
  }

  function renderLanding(config) {
    const week = config.storyOfTheWeek;
    if (!week) return;
    const root = document.querySelector("[data-week]");
    if (!root) return;
    root.hidden = false;
    root.querySelector("[data-week-text]").textContent = storiesApi.excerpt(week, 220);
    root.querySelector("[data-week-credit]").textContent = storiesApi.credit(week);
    const link = root.querySelector("[data-week-link]");
    if (link) link.href = storiesApi.storyPath(week);
  }

  storiesApi.loadStories().then(function (config) {
    if (page === "stories") renderCollection(config);
    else if (page === "story") renderStory(config);
    else renderLanding(config);
  }).catch(function () {
    const error = document.querySelector("[data-load-error]");
    if (error) error.hidden = false;
  });
})();
