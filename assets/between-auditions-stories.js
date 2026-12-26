(function (root) {
  const PENDING_KEY = "at-pending-story";
  const AUTHORED_KEY = "at-authored-stories";

  function track(name, params) {
    if (typeof root.gtag === "function") root.gtag("event", name, params || {});
  }

  function approved(stories) {
    const seen = {};
    return (stories || []).filter(function (story) {
      if (!story || story.status !== "approved" || !story.text) return false;
      const key = story.slug || story.id;
      if (!key || seen[key]) return false;
      seen[key] = true;
      return true;
    }).map(function (story) {
      return Object.assign({}, story, { slug: story.slug || story.id });
    });
  }

  function credit(story) {
    if (!story) return "Anonymous Actor";
    if (story.illustrative) return "Illustrative story";
    if (story.anonymous || !story.displayName) return "Anonymous Actor";
    return story.location ? story.displayName + " · " + story.location : story.displayName;
  }

  function authorName(story) {
    if (!story || story.anonymous || !story.displayName) return "Anonymous Actor";
    return story.displayName;
  }

  function storyPath(story) {
    const slug = encodeURIComponent(story.slug || story.id);
    if (story && story.localOnly) {
      return "/between-auditions/stories/story.html?slug=" + slug;
    }
    return "/between-auditions/stories/" + slug + "/";
  }

  function storyUrl(story) {
    return "https://auditiontracker.co.uk" + storyPath(story);
  }

  function excerpt(story, limit) {
    const text = String((story && (story.excerpt || story.text)) || "").trim();
    if (text.length <= limit) return text;
    const cut = text.slice(0, limit);
    const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(" "));
    return (stop > 40 ? cut.slice(0, stop) : cut).trim() + "…";
  }

  function localPublished() {
    try { return JSON.parse(localStorage.getItem("at-living-published") || "[]"); }
    catch (err) { return []; }
  }

  function rememberPublished(story) {
    if (!story || !story.text) return;
    const record = Object.assign({}, story, {
      id: story.id || ("story-" + Date.now()),
      slug: story.slug || story.id || ("story-" + Date.now()),
      status: "approved",
      illustrative: false,
      personal: true,
      publishedAt: story.publishedAt || story.submittedAt || new Date().toISOString()
    });
    try {
      const list = localPublished().filter(function (item) {
        if (record.id && item.id === record.id) return false;
        if (record.slug && item.slug && item.slug === record.slug) return false;
        return true;
      });
      list.unshift(record);
      localStorage.setItem("at-living-published", JSON.stringify(list.slice(0, 40)));
    } catch (err) {}
  }

  function authoredStories() {
    try {
      const stored = JSON.parse(localStorage.getItem(AUTHORED_KEY) || "[]");
      if (Array.isArray(stored) && stored.length) return stored;
    } catch (err) {}
    const pending = pendingStory();
    return pending && pending.text ? [pending] : [];
  }

  function rememberAuthored(story) {
    if (!story || !story.text) return;
    const id = story.id || ("story-" + Date.now());
    const existing = findAuthored(story.slug || id);
    const record = {
      id: id,
      slug: story.slug || id,
      editToken: story.editToken || (existing && existing.editToken) || "",
      text: story.text,
      displayName: story.displayName || "",
      location: story.location || "",
      anonymous: !!story.anonymous,
      accent: story.accent || (existing && existing.accent) || "gold",
      status: story.status || "approved",
      submittedAt: story.submittedAt || (existing && existing.submittedAt) || new Date().toISOString(),
      publishedAt: story.publishedAt || story.submittedAt || (existing && existing.publishedAt) || new Date().toISOString(),
      illustrative: false,
      personal: true,
      localOnly: !!story.localOnly
    };
    try {
      const list = authoredStories().filter(function (item) {
        if (record.id && item.id === record.id) return false;
        if (record.slug && item.slug && item.slug === record.slug) return false;
        return true;
      });
      list.unshift(record);
      localStorage.setItem(AUTHORED_KEY, JSON.stringify(list.slice(0, 30)));
    } catch (err) {}
    rememberPending(record);
  }

  function sameStory(a, b) {
    if (!a || !b) return false;
    if (a.id && b.id && a.id === b.id) return true;
    if (a.slug && b.slug && a.slug === b.slug) return true;
    return false;
  }

  function editTokenFor(story) {
    if (!story) return "";
    if (story.editToken) return story.editToken;
    const match = authoredStories().find(function (item) { return sameStory(item, story); });
    return (match && match.editToken) || "";
  }

  function removeLocalRecord(story) {
    try {
      const nextPub = localPublished().filter(function (item) { return !sameStory(item, story); });
      localStorage.setItem("at-living-published", JSON.stringify(nextPub));
    } catch (err) {}
    try {
      const nextAuth = authoredStories().filter(function (item) { return !sameStory(item, story); });
      localStorage.setItem(AUTHORED_KEY, JSON.stringify(nextAuth));
    } catch (err) {}
    try {
      const pending = pendingStory();
      if (pending && sameStory(pending, story)) sessionStorage.removeItem(PENDING_KEY);
    } catch (err) {}
  }

  async function updateStory(story, updates) {
    if (!story || !isOwnStory(story)) {
      const err = new Error("Only the actor who wrote this story can edit it.");
      err.userMessage = err.message;
      throw err;
    }
    const text = String((updates && (updates.text !== undefined ? updates.text : updates.story)) || "").trim();
    const firstName = String((updates && (updates.firstName !== undefined ? updates.firstName : updates.displayName)) || "").trim().slice(0, 40);
    const location = String((updates && updates.location) || "").trim().slice(0, 60);
    const anonymous = !!(updates && updates.anonymous) || !firstName;

    if (text.length < 12) {
      const err = new Error("Write a little more of your story before saving.");
      err.userMessage = err.message;
      throw err;
    }
    if (text.length > 1800) {
      const err = new Error("Please shorten your story before saving.");
      err.userMessage = err.message;
      throw err;
    }
    if (root.ATStoryLanguage && (
      root.ATStoryLanguage.containsBlockedLanguage(text) ||
      root.ATStoryLanguage.containsBlockedLanguage(firstName) ||
      root.ATStoryLanguage.containsBlockedLanguage(location)
    )) {
      const err = new Error("Please rewrite your story without cursing or offensive language.");
      err.userMessage = err.message;
      throw err;
    }

    const token = editTokenFor(story);
    let serverStory = null;
    if (!story.localOnly && token) {
      const res = await fetch("/api/wall/stories/" + encodeURIComponent(story.id || story.slug), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Story-Edit-Token": token
        },
        body: JSON.stringify({
          editToken: token,
          story: text,
          firstName: firstName,
          location: location,
          anonymous: anonymous
        })
      }).catch(function () { return null; });
      if (res && res.status !== 404 && res.status !== 405) {
        const data = await res.json().catch(function () { return null; });
        if (!res.ok) {
          const err = new Error((data && data.error) || "Your story could not be updated.");
          err.userMessage = err.message;
          throw err;
        }
        serverStory = data && data.story ? data.story : null;
      }
    }

    const updated = Object.assign({}, story, serverStory || {}, {
      id: story.id,
      slug: story.slug || story.id,
      editToken: token,
      text: (serverStory && serverStory.text) || text,
      excerpt: "",
      displayName: anonymous ? "" : firstName,
      location: anonymous ? "" : location,
      anonymous: anonymous,
      personal: true,
      illustrative: false,
      status: story.status || "approved",
      updatedAt: new Date().toISOString()
    });

    rememberPublished(updated);
    rememberAuthored(updated);
    track("story_edit");
    return updated;
  }

  async function deleteStory(story) {
    if (!story || !isOwnStory(story)) {
      const err = new Error("Only the actor who wrote this story can delete it.");
      err.userMessage = err.message;
      throw err;
    }
    const token = editTokenFor(story);
    if (!story.localOnly && token) {
      const res = await fetch("/api/wall/stories/" + encodeURIComponent(story.id || story.slug), {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Story-Edit-Token": token
        },
        body: JSON.stringify({ editToken: token })
      }).catch(function () { return null; });
      if (res && res.status !== 404 && res.status !== 405 && !res.ok) {
        const data = await res.json().catch(function () { return null; });
        const err = new Error((data && data.error) || "Your story could not be deleted.");
        err.userMessage = err.message;
        throw err;
      }
    }
    removeLocalRecord(story);
    track("story_delete");
    return { ok: true, id: story.id, slug: story.slug };
  }

  function latestAuthored() {
    const list = authoredStories();
    return list.length ? list[0] : null;
  }

  function findAuthored(idOrSlug) {
    if (!idOrSlug) return latestAuthored();
    const needle = decodeURIComponent(String(idOrSlug)).replace(/\/$/, "");
    return authoredStories().find(function (item) {
      return item.id === needle || (item.slug && item.slug === needle);
    }) || null;
  }

  function isOwnStory(story) {
    if (!story || story.illustrative) return false;
    if (story.personal) return true;
    const mine = authoredStories();
    return mine.some(function (item) {
      if (story.id && item.id && item.id === story.id) return true;
      if (story.slug && item.slug && item.slug === story.slug) return true;
      return false;
    });
  }

  function rememberPending(story) {
    try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(story)); }
    catch (err) {}
  }

  function pendingStory() {
    try { return JSON.parse(sessionStorage.getItem(PENDING_KEY) || "null"); }
    catch (err) { return null; }
  }

  function loadStories() {
    const fromApi = fetch("/api/wall/stories").then(function (response) {
      if (!response.ok) throw new Error("no api");
      return response.json();
    }).catch(function () { return null; });

    const fromFile = fetch("/assets/living-wall-stories.json").then(function (response) {
      return response.json();
    });

    return Promise.all([fromApi, fromFile]).then(function (results) {
      const apiData = results[0];
      const fileData = results[1] || {};
      const apiLive = !!(apiData && Array.isArray(apiData.stories));
      const apiStories = apiLive ? approved(apiData.stories) : [];
      const fileStories = approved(fileData.stories || []);
      const baseStories = apiStories.length ? apiStories : fileStories;
      const localStories = approved(localPublished()).map(function (story) {
        return apiLive ? story : Object.assign({}, story, { localOnly: true });
      });
      const stories = approved(localStories.concat(baseStories));
      const weekId = (apiData && apiData.storyOfTheWeek) || fileData.storyOfTheWeek || "";
      const week = stories.find(function (story) { return story.id === weekId || story.slug === weekId; })
        || stories.find(function (story) { return story.featured; })
        || stories[0]
        || null;
      return {
        stories: stories,
        storyOfTheWeek: week,
        termsVersion: fileData.termsVersion || "2026-12-23",
        submitEndpoint: fileData.submitEndpoint || "https://formsubmit.co/ajax/info@auditiontracker.co.uk",
        apiLive: apiLive
      };
    });
  }

  function storyMailto(payload) {
    const lines = [
      "Story:",
      payload.story || "",
      "",
      "First name: " + (payload.firstName || "(not given)"),
      "Location: " + (payload.location || "(not given)"),
      "Publish anonymously: " + (payload.anonymous ? "yes" : "no"),
      "Email: " + (payload.email || "(not given)"),
      "Permission to publish: yes"
    ];
    return "mailto:info@auditiontracker.co.uk?subject="
      + encodeURIComponent("Between Auditions story submission")
      + "&body=" + encodeURIComponent(lines.join("\n"));
  }

  async function submitStory(payload, options) {
    const opts = options || {};
    const apiRes = await fetch("/api/wall/stories", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload)
    }).catch(function () { return null; });

    if (apiRes && apiRes.status !== 404 && apiRes.status !== 405) {
      const data = await apiRes.json().catch(function () { return null; });
      if (apiRes.ok && data) {
        return Object.assign({ ok: true, delivered: true, mode: "api" }, data);
      }
      if (data && data.error) {
        const err = new Error(data.error);
        err.userMessage = data.error;
        throw err;
      }
    }

    let endpoint = opts.submitEndpoint || "";
    if (!endpoint) {
      const loaded = await loadStories().catch(function () { return null; });
      endpoint = (loaded && loaded.submitEndpoint) || "https://formsubmit.co/ajax/info@auditiontracker.co.uk";
    }

    // Use FormData without Content-Type: application/json so the browser sends a
    // CORS-simple POST with no OPTIONS preflight that proxies/CDNs can reject.
    const formData = new FormData();
    formData.append("_subject", opts.subject || "Between Auditions published story");
    formData.append("_template", "box");
    formData.append("_captcha", "false");
    formData.append("story", payload.story || "");
    formData.append("firstName", payload.firstName || "(not given)");
    formData.append("location", payload.location || "(not given)");
    formData.append("anonymous", payload.anonymous ? "yes" : "no");
    formData.append("email", payload.email || "(not given)");
    formData.append("consent", "yes");
    formData.append("termsVersion", payload.termsVersion || "2026-12-23");
    formData.append("status", "approved");

    let delivered = false;
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? root.setTimeout(function () { controller.abort(); }, 8000) : 0;
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: formData,
        signal: controller ? controller.signal : undefined
      });
      delivered = !!(res && res.ok);
    } catch (err) {
      delivered = false;
    } finally {
      if (timer) root.clearTimeout(timer);
    }

    const id = "story-" + Date.now();
    return {
      ok: true,
      delivered: delivered,
      mode: delivered ? "email" : "local",
      status: "approved",
      localOnly: true,
      id: id,
      slug: id,
      mailtoUrl: storyMailto(payload)
    };
  }

  function findStory(stories, slug) {
    const needle = decodeURIComponent(String(slug || "")).replace(/\/$/, "");
    return (stories || []).find(function (story) {
      return story.slug === needle || story.id === needle;
    }) || null;
  }

  function slugFromPath(pathname) {
    const match = String(pathname || "").match(/\/between-auditions\/stories\/([^/]+)\/?$/);
    if (!match) return "";
    if (match[1] === "index.html" || match[1] === "story.html") return "";
    return match[1];
  }

  root.ATStories = {
    track: track,
    approved: approved,
    credit: credit,
    authorName: authorName,
    storyPath: storyPath,
    storyUrl: storyUrl,
    excerpt: excerpt,
    localPublished: localPublished,
    rememberPublished: rememberPublished,
    authoredStories: authoredStories,
    rememberAuthored: rememberAuthored,
    latestAuthored: latestAuthored,
    findAuthored: findAuthored,
    isOwnStory: isOwnStory,
    rememberPending: rememberPending,
    pendingStory: pendingStory,
    loadStories: loadStories,
    submitStory: submitStory,
    updateStory: updateStory,
    deleteStory: deleteStory,
    storyMailto: storyMailto,
    findStory: findStory,
    slugFromPath: slugFromPath
  };
})(window);
