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
    return "/between-auditions/stories/" + encodeURIComponent(story.slug || story.id) + "/";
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
    const record = {
      id: story.id || ("authored-" + Date.now()),
      slug: story.slug || "",
      text: story.text,
      displayName: story.displayName || "",
      location: story.location || "",
      anonymous: !!story.anonymous,
      accent: story.accent || "gold",
      status: story.status || "pending",
      submittedAt: story.submittedAt || new Date().toISOString(),
      illustrative: false,
      personal: true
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

    return fromApi.then(function (apiData) {
      return fetch("/assets/living-wall-stories.json").then(function (response) {
        return response.json();
      }).then(function (fileData) {
        const apiStories = apiData && Array.isArray(apiData.stories) ? approved(apiData.stories) : [];
        const fileStories = approved(fileData.stories || []);
        const stories = apiStories.length ? apiStories : fileStories;
        const weekId = (apiData && apiData.storyOfTheWeek) || fileData.storyOfTheWeek || "";
        const week = stories.find(function (story) { return story.id === weekId || story.slug === weekId; })
          || stories.find(function (story) { return story.featured; })
          || stories[0]
          || null;
        return {
          stories: stories,
          storyOfTheWeek: week,
          termsVersion: fileData.termsVersion || "2026-12-23",
          submitEndpoint: fileData.submitEndpoint || "",
          apiLive: !!(apiData && Array.isArray(apiData.stories))
        };
      });
    });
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
    authoredStories: authoredStories,
    rememberAuthored: rememberAuthored,
    latestAuthored: latestAuthored,
    findAuthored: findAuthored,
    isOwnStory: isOwnStory,
    rememberPending: rememberPending,
    pendingStory: pendingStory,
    loadStories: loadStories,
    findStory: findStory,
    slugFromPath: slugFromPath
  };
})(window);
