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

  function setGroupPressed(root, attr, value) {
    root.querySelectorAll("[" + attr + "]").forEach(function (item) {
      item.setAttribute("aria-pressed", item.getAttribute(attr) === value ? "true" : "false");
    });
  }

  function renderArtworkPanel(root, story, published) {
    if (!root || !artwork || !story) return;
    root.hidden = false;

    const canvas = root.querySelector("[data-artwork-preview]");
    const anonWrap = root.querySelector("[data-artwork-anon-wrap]");
    const anonInput = root.querySelector("[data-artwork-anon]");
    const copyBtn = root.querySelector("[data-copy-link]");
    const note = root.querySelector("[data-artwork-note]");

    const hasNamedAuthor = !!(story.displayName && !story.illustrative);
    const defaultTemplate = artwork.TEMPLATES[story.accent] ? story.accent : "gold";
    root._art = {
      story: story,
      published: !!published,
      options: {
        template: defaultTemplate,
        backdrop: "waiting-room",
        size: "story",
        anonymous: !hasNamedAuthor || !!story.anonymous
      }
    };

    function paint() {
      const current = root._art;
      if (!current) return;
      artwork.draw(canvas, current.story, current.options);
    }

    setGroupPressed(root, "data-template", root._art.options.template);
    setGroupPressed(root, "data-backdrop", root._art.options.backdrop);
    setGroupPressed(root, "data-size", root._art.options.size);

    if (anonWrap && anonInput) {
      anonWrap.hidden = !hasNamedAuthor;
      anonInput.checked = root._art.options.anonymous;
    }

    if (copyBtn) {
      copyBtn.hidden = !published || !!story.localOnly;
      copyBtn.textContent = "Copy story link";
    }

    if (note) {
      note.textContent = (published && !story.localOnly)
        ? "Your story is live. Customise the look, download the PNG, or share your story link."
        : "Your story is live on your wall. Customise the look and download or share your custom PNG artwork.";
    }

    if (!root._artBound) {
      root._artBound = true;

      root.querySelectorAll("[data-template]").forEach(function (button) {
        button.addEventListener("click", function () {
          root._art.options.template = button.getAttribute("data-template");
          setGroupPressed(root, "data-template", root._art.options.template);
          paint();
        });
      });

      root.querySelectorAll("[data-backdrop]").forEach(function (button) {
        button.addEventListener("click", function () {
          root._art.options.backdrop = button.getAttribute("data-backdrop");
          setGroupPressed(root, "data-backdrop", root._art.options.backdrop);
          paint();
        });
      });

      root.querySelectorAll("[data-size]").forEach(function (button) {
        button.addEventListener("click", function () {
          root._art.options.size = button.getAttribute("data-size");
          setGroupPressed(root, "data-size", root._art.options.size);
          paint();
        });
      });

      if (anonInput) {
        anonInput.addEventListener("change", function () {
          root._art.options.anonymous = anonInput.checked;
          paint();
        });
      }

      const downloadBtn = root.querySelector("[data-download-art]");
      if (downloadBtn) {
        downloadBtn.addEventListener("click", async function () {
          const current = root._art;
          const blob = await artwork.renderBlob(current.story, current.options);
          const name = "every-actor-has-a-story-" + current.options.template + "-" + current.options.size + ".png";
          artwork.download(blob, name);
          storiesApi.track("story_artwork_download", {
            template: current.options.template,
            backdrop: current.options.backdrop,
            size: current.options.size
          });
        });
      }

      const shareBtn = root.querySelector("[data-share-art]");
      if (shareBtn) {
        shareBtn.addEventListener("click", async function () {
          const current = root._art;
          const blob = await artwork.renderBlob(current.story, current.options);
          const file = new File([blob], "every-actor-has-a-story.png", { type: "image/png" });
          storiesApi.track("share_button_click", { kind: "story_artwork" });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: "Every Actor Has a Story",
              text: "My story on Between Auditions."
            });
            return;
          }
          artwork.download(blob, file.name);
        });
      }

      if (copyBtn) {
        copyBtn.addEventListener("click", async function () {
          const current = root._art;
          if (!current || !current.published) return;
          await navigator.clipboard.writeText(storiesApi.storyUrl(current.story));
          copyBtn.textContent = "Link copied";
          storiesApi.track("share_button_click", { kind: "story_link" });
        });
      }
    }

    paint();
  }

  function languageProblem(text) {
    if (window.ATStoryLanguage && window.ATStoryLanguage.containsBlockedLanguage(text)) {
      return "Please rewrite your story without cursing or offensive language.";
    }
    return "";
  }

  const formConfig = {
    termsVersion: "2026-12-23",
    submitEndpoint: "https://formsubmit.co/ajax/info@auditiontracker.co.uk"
  };

  function setSuccessWithFallback(node, message, mailtoUrl) {
    if (!node) return;
    node.hidden = false;
    node.className = "ba-success";
    node.textContent = message;
    if (mailtoUrl) {
      node.appendChild(document.createTextNode(" "));
      const link = document.createElement("a");
      link.href = mailtoUrl;
      link.textContent = "Email story for review";
      link.style.color = "inherit";
      link.style.textDecoration = "underline";
      node.appendChild(link);
    }
  }

  function refreshMyArtworkBar(stories) {
    const myBar = document.querySelector("[data-my-artwork-bar]");
    const panel = document.querySelector("[data-artwork-panel]");
    const mine = storiesApi.authoredStories();
    if (!myBar || !mine.length) return;
    myBar.hidden = false;
    const openBtn = myBar.querySelector("[data-open-my-artwork]");
    if (openBtn && !openBtn._bound) {
      openBtn._bound = true;
      openBtn.addEventListener("click", function () {
        const latest = storiesApi.latestAuthored();
        if (!latest) return;
        const list = (myBar._stories || stories || []);
        const liveMatch = storiesApi.findStory(list, latest.slug || latest.id);
        renderArtworkPanel(panel, liveMatch || latest, !!liveMatch);
        if (panel) panel.scrollIntoView({ block: "start", behavior: "smooth" });
      });
    }
    if (stories) myBar._stories = stories;
  }

  function createStoryListItem(story) {
    const link = document.createElement("a");
    link.href = storiesApi.storyPath(story);
    link.innerHTML = "<span class='meta'></span><span><strong></strong><p></p></span>";
    link.querySelector(".meta").textContent = story.illustrative ? "Illustrative" : (story.personal ? "Your story" : "Actor story");
    link.querySelector("strong").textContent = storiesApi.credit(story);
    link.querySelector("p").textContent = storiesApi.excerpt(story, 180);
    return link;
  }

  function bindForm(form) {
    if (!form || form._bound) return;
    form._bound = true;
    const error = form.querySelector("[data-form-error]");
    const success = document.querySelector("[data-form-success]");
    const submitBtn = form.querySelector("button[type='submit']");
    const defaultLabel = submitBtn ? submitBtn.textContent : "Send my story";
    let submitting = false;

    function showError(msg) {
      setStatus(error, msg, "error");
      if (msg && error) error.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (submitting) return;
      const data = new FormData(form);
      const payload = {
        story: String(data.get("story") || "").trim(),
        firstName: String(data.get("firstName") || "").trim(),
        location: String(data.get("location") || "").trim(),
        anonymous: data.get("anonymous") === "on",
        email: String(data.get("email") || "").trim(),
        consent: data.get("consent") === "on",
        termsVersion: formConfig.termsVersion,
        website: String(data.get("website") || "")
      };
      if (payload.website) return showError("Please try again.");
      if (payload.story.length < 12) return showError("Write a little more of your story before sharing.");
      const language = languageProblem(payload.story) || languageProblem(payload.firstName) || languageProblem(payload.location);
      if (language) return showError(language);
      if (!payload.consent) return showError("Please confirm permission to publish your story.");

      showError("");
      submitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Sending…";
      }

      storiesApi.submitStory(payload, {
        submitEndpoint: formConfig.submitEndpoint,
        subject: "Between Auditions published story"
      }).then(function (result) {
        const id = (result && result.id) || ("story-" + Date.now());
        const published = {
          id: id,
          slug: (result && result.slug) || id,
          text: payload.story,
          displayName: payload.anonymous ? "" : payload.firstName,
          location: payload.anonymous ? "" : payload.location,
          anonymous: payload.anonymous || !payload.firstName,
          accent: (result && result.story && result.story.accent) || "gold",
          status: (result && result.status) || "approved",
          localOnly: !!(result && result.localOnly),
          personal: true,
          illustrative: false
        };
        storiesApi.rememberPublished(published);
        storiesApi.rememberAuthored(published);
        storiesApi.track("story_submit");
        const list = document.querySelector("[data-story-list]");
        if (list) list.prepend(createStoryListItem(published));
        form.reset();
        const anonField = form.querySelector("[name='anonymous']");
        if (anonField) anonField.checked = true;
        if (result && result.delivered === false) {
          setSuccessWithFallback(
            success,
            "Your story is now on your wall and your artwork is ready below. Automatic inbox copy was blocked by your browser or network —",
            result.mailtoUrl
          );
        } else {
          setStatus(success, "Your story is live on the wall. You can customise and download your story artwork below.", "success");
        }
        refreshMyArtworkBar();
        const panel = document.querySelector("[data-artwork-panel]");
        renderArtworkPanel(panel, published, published.status === "approved");
        if (panel) panel.scrollIntoView({ block: "start", behavior: "smooth" });
      }).catch(function (err) {
        showError((err && (err.userMessage || err.message)) || "Your story could not be sent. Your words are still here.");
      }).finally(function () {
        submitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = defaultLabel;
        }
      });
    });
  }

  if (page === "stories") {
    bindForm(document.querySelector("[data-story-form]"));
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
      list.appendChild(createStoryListItem(story));
    });
    const surprise = document.querySelector("[data-surprise]");
    if (surprise) {
      surprise.addEventListener("click", function () {
        if (!config.stories.length) return;
        const story = config.stories[Math.floor(Math.random() * config.stories.length)];
        window.location.href = storiesApi.storyPath(story);
      });
    }
    if (config.termsVersion) formConfig.termsVersion = config.termsVersion;
    if (config.submitEndpoint) formConfig.submitEndpoint = config.submitEndpoint;
    bindForm(document.querySelector("[data-story-form]"));

    const params = new URLSearchParams(location.search);
    const panel = document.querySelector("[data-artwork-panel]");
    refreshMyArtworkBar(config.stories);

    if (params.get("preview") === "1") {
      const chosen = storiesApi.findAuthored(params.get("id")) || storiesApi.latestAuthored();
      if (chosen && panel) {
        const liveMatch = storiesApi.findStory(config.stories, chosen.slug || chosen.id);
        renderArtworkPanel(panel, liveMatch || chosen, !!liveMatch || chosen.status === "approved");
        window.setTimeout(function () {
          panel.scrollIntoView({ block: "start" });
        }, 80);
      }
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

    const panel = document.querySelector("[data-artwork-panel]");
    const ownCta = document.querySelector("[data-own-story-cta]");
    if (storiesApi.isOwnStory(story)) {
      if (ownCta) ownCta.hidden = true;
      renderArtworkPanel(panel, story, true);
    } else {
      if (panel) panel.hidden = true;
      if (ownCta) ownCta.hidden = false;
    }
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
