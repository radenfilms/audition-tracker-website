#!/usr/bin/env node
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");
const STORE_PATH = path.join(DATA_DIR, "wall-store.json");
const PASSWORD_PATH = path.join(DATA_DIR, "admin-password.txt");
const SEED_PATH = path.join(ROOT, "assets", "living-wall-stories.json");
const language = require("../assets/story-language.js");
const PORT = Number(process.env.PORT || 4173);
const sessions = new Map();
const hits = new Map();

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml"
};

function ensureStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(PASSWORD_PATH)) {
    const password = process.env.WALL_ADMIN_PASSWORD || crypto.randomBytes(9).toString("base64url");
    fs.writeFileSync(PASSWORD_PATH, password + "\n", { mode: 0o600 });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const seed = JSON.parse(fs.readFileSync(SEED_PATH, "utf8"));
    const now = new Date().toISOString();
    const stories = (seed.stories || []).map(function (story) {
      return Object.assign({
        firstName: "",
        email: "",
        submittedAt: now,
        publishedAt: now,
        consent: true,
        termsVersion: seed.termsVersion,
        adminNotes: "",
        updatedAt: now
      }, story);
    });
    fs.writeFileSync(STORE_PATH, JSON.stringify({
      stories: stories,
      removals: [],
      storyOfTheWeek: seed.storyOfTheWeek || ""
    }, null, 2));
  }
}

function readStore() {
  ensureStore();
  const store = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
  let changed = false;
  store.stories = (store.stories || []).map(function (story) {
    if (!story.slug) {
      story.slug = story.id;
      changed = true;
    }
    return story;
  });
  if (!store.storyOfTheWeek) {
    store.storyOfTheWeek = "starter-corridor";
    changed = true;
  }
  if (changed) writeStore(store);
  return store;
}

function writeStore(store) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2));
}

function adminPassword() {
  if (process.env.WALL_ADMIN_PASSWORD) return process.env.WALL_ADMIN_PASSWORD;
  return fs.readFileSync(PASSWORD_PATH, "utf8").trim();
}

function slugify(text, id) {
  const base = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .split("-")
    .filter(Boolean)
    .slice(0, 6)
    .join("-");
  return (base || "story") + "-" + String(id || "").replace(/^story-/, "").slice(0, 6);
}

function publicStory(story) {
  return {
    id: story.id,
    slug: story.slug || story.id,
    text: story.text,
    excerpt: story.excerpt || story.displayExcerpt || "",
    displayName: story.anonymous ? "" : (story.displayName || story.firstName || ""),
    location: story.anonymous ? "" : (story.location || ""),
    anonymous: !!story.anonymous,
    illustrative: !!story.illustrative,
    featured: !!story.featured,
    accent: story.accent || "gold",
    status: "approved",
    publishedAt: story.publishedAt || story.submittedAt || ""
  };
}

function send(res, status, body, headers) {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  res.writeHead(status, Object.assign({
    "Content-Type": typeof body === "string" ? "text/plain; charset=utf-8" : "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  }, headers || {}));
  res.end(payload);
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    const chunks = [];
    let size = 0;
    req.on("data", function (chunk) {
      size += chunk.length;
      if (size > 1000000) {
        reject(new Error("too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", function () {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch (err) { reject(err); }
    });
  });
}

function clientIp(req) {
  return req.socket.remoteAddress || "unknown";
}

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(function (time) { return now - time < 60 * 60 * 1000; });
  if (recent.length >= 5) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

function cleanText(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function cleanStory(value) {
  return String(value || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function cookieToken(req) {
  const header = req.headers.cookie || "";
  const match = header.match(/(?:^|;\s*)wall_admin=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

function isAdmin(req) {
  const token = cookieToken(req);
  const session = sessions.get(token);
  return !!(session && session.expires > Date.now());
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, function (ch) {
    return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
  });
}

function storyCredit(story) {
  if (story.illustrative) return "Illustrative story";
  if (story.anonymous || !(story.displayName || story.firstName)) return "Anonymous Actor";
  return story.displayName || story.firstName;
}

function storyHtml(story) {
  const html = fs.readFileSync(path.join(ROOT, "between-auditions/stories/story.html"), "utf8");
  const credit = storyCredit(story);
  const title = credit + " — Between Auditions";
  const description = String(story.excerpt || story.text || "").replace(/\s+/g, " ").trim().slice(0, 160);
  const url = "https://auditiontracker.co.uk/between-auditions/stories/" + encodeURIComponent(story.slug || story.id) + "/";
  return html
    .replace(/<title>[^<]*<\/title>/, "<title>" + escapeHtml(title) + "</title>")
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + escapeHtml(description) + '">')
    .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + escapeHtml(title) + '">')
    .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + escapeHtml(description) + '">')
    .replace("</head>", '    <link rel="canonical" href="' + escapeHtml(url) + '">\n    <meta property="og:url" content="' + escapeHtml(url) + '">\n</head>');
}

function serveStatic(req, res) {
  let urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const storyRoute = urlPath.match(/^\/between-auditions\/stories\/([^/]+)\/?$/);
  if (storyRoute && storyRoute[1] !== "index.html" && storyRoute[1] !== "story.html") {
    const slug = storyRoute[1];
    const story = readStore().stories.find(function (item) {
      return item.status === "approved" && (item.slug === slug || item.id === slug);
    });
    if (!story) {
      return fs.readFile(path.join(ROOT, "404.html"), function (err, data) {
        if (err) return send(res, 404, "Not found");
        res.writeHead(404, { "Content-Type": TYPES[".html"] });
        res.end(data);
      });
    }
    try {
      res.writeHead(200, { "Content-Type": TYPES[".html"], "Cache-Control": "no-store" });
      res.end(storyHtml(story));
    } catch (err) {
      send(res, 500, "Not found");
    }
    return;
  }
  if (urlPath.endsWith("/")) urlPath += "index.html";
  const filePath = path.normalize(path.join(ROOT, urlPath));
  if (!filePath.startsWith(ROOT)) return send(res, 403, "Forbidden");
  fs.readFile(filePath, function (err, data) {
    if (err) {
      if (!path.extname(urlPath)) {
        return fs.readFile(path.join(ROOT, "404.html"), function (missingErr, missing) {
          if (missingErr) return send(res, 404, "Not found");
          res.writeHead(404, { "Content-Type": TYPES[".html"] });
          res.end(missing);
        });
      }
      return send(res, 404, "Not found");
    }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(filePath)] || "application/octet-stream" });
    res.end(data);
  });
}

async function handleApi(req, res) {
  const url = new URL(req.url, "http://localhost");

  if (req.method === "GET" && url.pathname === "/api/wall/stories") {
    const store = readStore();
    const stories = store.stories
      .filter(function (story) { return story.status === "approved"; })
      .map(function (story, index) { return { story: story, index: index }; })
      .sort(function (a, b) {
        const at = Date.parse(a.story.publishedAt || a.story.submittedAt || "") || 0;
        const bt = Date.parse(b.story.publishedAt || b.story.submittedAt || "") || 0;
        if (at !== bt) return bt - at;
        return a.index - b.index;
      })
      .map(function (entry) { return publicStory(entry.story); });
    return send(res, 200, { stories: stories, storyOfTheWeek: store.storyOfTheWeek || "" });
  }

  const publicStoryMatch = url.pathname.match(/^\/api\/wall\/stories\/([^/]+)$/);
  if (req.method === "GET" && publicStoryMatch) {
    const story = readStore().stories.find(function (item) {
      return item.status === "approved" && (item.slug === publicStoryMatch[1] || item.id === publicStoryMatch[1]);
    });
    if (!story) return send(res, 404, { ok: false });
    return send(res, 200, { story: publicStory(story) });
  }

  if (req.method === "POST" && url.pathname === "/api/wall/stories") {
    if (rateLimited(clientIp(req))) return send(res, 429, { ok: false, error: "Please try again later." });
    const body = await readBody(req);
    if (body.website) return send(res, 400, { ok: false, error: "Rejected." });
    const story = cleanStory(body.story);
    if (story.length < 12) return send(res, 400, { ok: false, error: "Write a little more of your story before sharing." });
    if (story.length > 1800) return send(res, 400, { ok: false, error: "Please shorten your story before sharing." });
    const firstName = cleanText(body.firstName, 40);
    const location = cleanText(body.location, 60);
    if (language.containsBlockedLanguage(story) || language.containsBlockedLanguage(firstName) || language.containsBlockedLanguage(location)) {
      return send(res, 400, { ok: false, error: "Please rewrite your story without cursing or offensive language." });
    }
    if (!body.consent) return send(res, 400, { ok: false, error: "Consent is required." });
    const email = cleanText(body.email, 120);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { ok: false, error: "Email is invalid." });
    const now = new Date().toISOString();
    const accents = ["turquoise", "folly", "gold"];
    const anonymous = body.anonymous !== false || !firstName;
    const id = "story-" + crypto.randomBytes(6).toString("hex");
    const editToken = crypto.randomBytes(18).toString("hex");
    const record = {
      id: id,
      slug: slugify(story, id),
      editToken: editToken,
      text: story,
      excerpt: "",
      displayExcerpt: "",
      firstName: firstName,
      displayName: firstName,
      location: location,
      anonymous: anonymous,
      email: email,
      submittedAt: now,
      publishedAt: now,
      status: "approved",
      featured: false,
      accent: accents[Math.floor(Math.random() * accents.length)],
      illustrative: false,
      consent: true,
      termsVersion: cleanText(body.termsVersion, 40) || "2026-12-23",
      adminNotes: "",
      updatedAt: now
    };
    const store = readStore();
    store.stories.unshift(record);
    writeStore(store);
    return send(res, 200, {
      ok: true,
      id: record.id,
      slug: record.slug,
      editToken: editToken,
      status: "approved",
      story: {
        id: record.id,
        slug: record.slug,
        text: record.text,
        displayName: record.anonymous ? "" : record.displayName,
        location: record.anonymous ? "" : record.location,
        anonymous: record.anonymous,
        accent: record.accent,
        status: "approved"
      }
    });
  }

  if ((req.method === "PATCH" || req.method === "DELETE") && publicStoryMatch) {
    const storyId = decodeURIComponent(publicStoryMatch[1]);
    const body = await readBody(req).catch(function () { return {}; });
    const token = cleanText((body && body.editToken) || req.headers["x-story-edit-token"] || "", 120);
    if (!token) return send(res, 401, { ok: false, error: "Author token required." });

    const store = readStore();
    const index = store.stories.findIndex(function (item) {
      return item.id === storyId || item.slug === storyId;
    });
    if (index === -1) return send(res, 404, { ok: false, error: "Story not found." });
    const existing = store.stories[index];
    if (!existing.editToken || existing.editToken !== token) {
      return send(res, 403, { ok: false, error: "Only the actor who wrote this story can change it." });
    }

    if (req.method === "DELETE") {
      store.stories.splice(index, 1);
      if (store.storyOfTheWeek === existing.id) store.storyOfTheWeek = "";
      writeStore(store);
      return send(res, 200, { ok: true, deleted: true, id: existing.id });
    }

    const nextText = cleanStory(body.story !== undefined ? body.story : body.text);
    if (nextText.length < 12) return send(res, 400, { ok: false, error: "Write a little more of your story before saving." });
    if (nextText.length > 1800) return send(res, 400, { ok: false, error: "Please shorten your story before saving." });
    const nextFirst = cleanText(body.firstName !== undefined ? body.firstName : body.displayName, 40);
    const nextLoc = cleanText(body.location, 60);
    if (language.containsBlockedLanguage(nextText) || language.containsBlockedLanguage(nextFirst) || language.containsBlockedLanguage(nextLoc)) {
      return send(res, 400, { ok: false, error: "Please rewrite your story without cursing or offensive language." });
    }
    const nextAnon = body.anonymous !== false || !nextFirst;
    existing.text = nextText;
    existing.firstName = nextFirst;
    existing.displayName = nextFirst;
    existing.location = nextLoc;
    existing.anonymous = nextAnon;
    existing.updatedAt = new Date().toISOString();
    writeStore(store);
    return send(res, 200, { ok: true, story: publicStory(existing) });
  }

  if (req.method === "POST" && url.pathname === "/api/wall/removals") {
    const body = await readBody(req);
    const store = readStore();
    store.removals = store.removals || [];
    store.removals.unshift({
      id: "removal-" + crypto.randomBytes(4).toString("hex"),
      storyId: cleanText(body.storyId, 80),
      detail: cleanText(body.detail, 500),
      email: cleanText(body.email, 120),
      createdAt: new Date().toISOString(),
      status: "open"
    });
    writeStore(store);
    return send(res, 200, { ok: true });
  }

  if (req.method === "POST" && url.pathname === "/api/admin/login") {
    const body = await readBody(req);
    if (String(body.password || "") !== adminPassword()) return send(res, 401, { ok: false });
    const token = crypto.randomBytes(18).toString("hex");
    sessions.set(token, { expires: Date.now() + 12 * 60 * 60 * 1000 });
    return send(res, 200, { ok: true }, { "Set-Cookie": "wall_admin=" + token + "; HttpOnly; SameSite=Strict; Path=/" });
  }

  if (!url.pathname.startsWith("/api/admin/")) return send(res, 404, { ok: false });
  if (!isAdmin(req)) return send(res, 401, { ok: false });

  if (req.method === "GET" && url.pathname === "/api/admin/stories") {
    return send(res, 200, readStore());
  }

  if (req.method === "POST" && url.pathname === "/api/admin/story-of-the-week") {
    const body = await readBody(req);
    const store = readStore();
    const story = store.stories.find(function (item) { return item.id === body.id && item.status === "approved"; });
    if (!story) return send(res, 400, { ok: false, error: "Choose an approved story." });
    store.storyOfTheWeek = story.id;
    writeStore(store);
    return send(res, 200, { ok: true, storyOfTheWeek: store.storyOfTheWeek });
  }

  const match = url.pathname.match(/^\/api\/admin\/stories\/([^/]+)$/);
  if (match && req.method === "PATCH") {
    const body = await readBody(req);
    const store = readStore();
    const story = store.stories.find(function (item) { return item.id === match[1]; });
    if (!story) return send(res, 404, { ok: false });
    const allowed = ["status", "featured", "displayName", "location", "anonymous", "excerpt", "displayExcerpt", "accent", "adminNotes"];
    allowed.forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(body, key)) story[key] = body[key];
    });
    if (story.status === "approved" && !story.publishedAt) story.publishedAt = new Date().toISOString();
    if (story.status === "archived" || story.status === "rejected") story.featured = false;
    if (story.status !== "approved" && store.storyOfTheWeek === story.id) store.storyOfTheWeek = "";
    story.updatedAt = new Date().toISOString();
    writeStore(store);
    return send(res, 200, { ok: true, story: story });
  }

  return send(res, 404, { ok: false });
}

ensureStore();

const server = http.createServer(function (req, res) {
  if ((req.url || "").startsWith("/api/")) {
    handleApi(req, res).catch(function () { send(res, 400, { ok: false, error: "Bad request" }); });
    return;
  }
  serveStatic(req, res);
});

server.listen(PORT, function () {
  console.log("Living wall preview: http://127.0.0.1:" + PORT + "/");
  console.log("Admin: http://127.0.0.1:" + PORT + "/stories/admin/");
  console.log("Admin password is in data/admin-password.txt");
});
