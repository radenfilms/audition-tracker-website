(function () {
  const assets = window.AT_HOME_ASSETS || {};
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desktopMq = window.matchMedia("(min-width: 901px)");

  function track(name, params) {
    if (typeof window.gtag === "function") {
      window.gtag("event", name, params || {});
    }
  }

  function applyAssets() {
    document.querySelectorAll("[data-asset]").forEach(function (img) {
      const path = img.getAttribute("data-asset").split(".");
      let value = assets;
      path.forEach(function (key) {
        value = value ? value[key] : null;
      });
      if (!value) return;
      if (typeof value === "string") {
        img.src = value;
        return;
      }
      if (value.src) img.src = value.src;
      if (value.desktop && !img.getAttribute("src")) img.src = value.desktop;
      if (value.alt) img.alt = value.alt;
      if (value.focal) img.style.objectPosition = value.focal;
      if (value.w) img.width = value.w;
      if (value.h) img.height = value.h;
    });

    const hero = document.querySelector("[data-hero-picture]");
    if (hero && assets.hero) {
      const mobile = hero.querySelector("source");
      const image = hero.querySelector("img");
      if (mobile) mobile.srcset = assets.hero.mobile;
      if (image) {
        image.src = assets.hero.desktop;
        image.alt = assets.hero.alt;
        image.style.objectPosition = assets.hero.focal;
      }
    }

    const closing = document.querySelector("[data-closing-picture]");
    if (closing && assets.closing) {
      const mobile = closing.querySelector("source");
      const image = closing.querySelector("img");
      if (mobile) mobile.srcset = assets.closing.mobile;
      if (image) {
        image.src = assets.closing.desktop;
        image.alt = assets.closing.alt;
        image.style.objectPosition = assets.closing.focal;
      }
    }

    function syncWorkPictures() {
      if (!Array.isArray(assets.work)) return;
      document.querySelectorAll("[data-work-picture]").forEach(function (picture) {
        const index = Number(picture.getAttribute("data-work-picture"));
        const item = assets.work[index];
        if (!item) return;
        const mobile = picture.querySelector("source");
        const image = picture.querySelector("img");
        if (mobile && item.src) mobile.srcset = item.src;
        if (image) {
          image.src = item.desktop || item.src;
          if (item.alt) image.alt = item.alt;
          image.style.objectPosition = (desktopMq.matches && item.desktopFocal) ? item.desktopFocal : (item.focal || "50% 50%");
        }
      });
    }
    syncWorkPictures();
    if (typeof desktopMq.addEventListener === "function") {
      desktopMq.addEventListener("change", syncWorkPictures);
    }
  }

  function setupNav() {
    const nav = document.querySelector(".site-nav");
    const toggle = document.querySelector(".nav-toggle");
    const links = document.querySelector(".nav-links");
    const onScroll = function () {
      nav.classList.toggle("is-solid", window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    if (toggle && links) {
      toggle.addEventListener("click", function () {
        const open = links.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
      links.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
          links.classList.remove("is-open");
          toggle.setAttribute("aria-expanded", "false");
          closeMore();
        });
      });
    }

    function closeMore() {
      document.querySelectorAll(".nav-more[open]").forEach(function (menu) {
        menu.removeAttribute("open");
      });
    }

    document.addEventListener("click", function (event) {
      if (!event.target.closest(".nav-more")) closeMore();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeMore();
        if (links && links.classList.contains("is-open") && toggle) {
          links.classList.remove("is-open");
          toggle.setAttribute("aria-expanded", "false");
          toggle.focus();
        }
      }
    });
    document.querySelectorAll(".nav-more a").forEach(function (link) {
      link.addEventListener("click", closeMore);
    });
  }

  function setupStories() {
    const modal = document.getElementById("story-modal");
    if (!modal || !assets.stories) return;
    const title = modal.querySelector("[data-story-title]");
    const copy = modal.querySelector("[data-story-copy]");
    const poster = modal.querySelector("[data-story-poster]");
    const stage = modal.querySelector("[data-story-stage]");
    const posterButton = modal.querySelector("[data-story-poster-button]");
    const note = modal.querySelector("[data-story-note]");
    const videoWrap = modal.querySelector("[data-story-video]");
    const audio = modal.querySelector("[data-story-audio]");
    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
    let activeStory = null;
    let stageFrames = [];
    let stageDots = [];
    let activeSceneIndex = -1;
    let syncRafId = 0;
    let syncIntervalId = 0;

    function stopSyncLoop() {
      if (syncRafId) {
        window.cancelAnimationFrame(syncRafId);
        syncRafId = 0;
      }
      if (syncIntervalId) {
        window.clearInterval(syncIntervalId);
        syncIntervalId = 0;
      }
    }

    function applyFrameMotion(index, time) {
      if (reduceMotion || !activeStory || !activeStory.scenes || !stageFrames[index]) return;
      const scenes = activeStory.scenes;
      const start = scenes[index].at || 0;
      const fallbackDuration = audio && isFinite(audio.duration) && audio.duration > start ? audio.duration : start + 18;
      const end = index + 1 < scenes.length ? scenes[index + 1].at : fallbackDuration;
      const span = Math.max(4, end - start);
      const raw = (time - start) / span;
      const p = Math.max(0, Math.min(1, raw));
      const eased = 1 - Math.pow(1 - p, 1.35);
      const isEven = index % 2 === 1;
      const scale = isEven ? (1.07 - 0.07 * eased) : (1.0 + 0.07 * eased);
      const tx = isEven ? (-0.9 + 1.8 * eased) : 0;
      const ty = isEven ? 0 : (-0.9 * eased);
      stageFrames[index].style.transform = "translate3d(" + tx.toFixed(3) + "%, " + ty.toFixed(3) + "%, 0) scale(" + scale.toFixed(4) + ")";
    }

    function setActiveScene(index) {
      if (!stageFrames.length) return;
      const clamped = Math.max(0, Math.min(stageFrames.length - 1, index));
      if (clamped === activeSceneIndex) return;
      const prevIndex = activeSceneIndex;
      activeSceneIndex = clamped;

      if (prevIndex >= 0 && stageFrames[prevIndex]) {
        stageFrames[prevIndex].classList.remove("is-active");
      }

      const incoming = stageFrames[clamped];
      if (incoming) {
        applyFrameMotion(clamped, audio ? (audio.currentTime || 0) : 0);
        incoming.classList.add("is-active");
      }

      stageDots.forEach(function (dot, i) {
        dot.classList.toggle("is-done", i < clamped);
        dot.classList.toggle("is-active", i === clamped);
      });
    }

    function syncSceneToAudio() {
      if (!activeStory || !activeStory.scenes || !activeStory.scenes.length || !audio) return;
      const t = audio.currentTime || 0;
      let target = 0;
      for (let i = 0; i < activeStory.scenes.length; i += 1) {
        if (t >= activeStory.scenes[i].at) target = i;
      }
      setActiveScene(target);
      applyFrameMotion(target, t);
    }

    function tickSyncLoop() {
      syncRafId = 0;
      if (!modal.open || !audio || audio.paused || audio.ended) return;
      syncSceneToAudio();
      syncRafId = window.requestAnimationFrame(tickSyncLoop);
    }

    function startSyncLoop() {
      stopSyncLoop();
      if (!modal.open || !audio || audio.paused || audio.ended) return;
      syncSceneToAudio();
      syncRafId = window.requestAnimationFrame(tickSyncLoop);
      syncIntervalId = window.setInterval(function () {
        if (!modal.open || !audio || audio.paused || audio.ended) {
          stopSyncLoop();
          return;
        }
        syncSceneToAudio();
      }, 200);
    }

    function setPosterInteractive(enabled, label) {
      if (!posterButton) return;
      posterButton.classList.toggle("is-interactive", Boolean(enabled));
      if (enabled) {
        posterButton.setAttribute("role", "button");
        posterButton.setAttribute("tabindex", "0");
        posterButton.setAttribute("aria-label", label || "Play or pause story");
      } else {
        posterButton.removeAttribute("role");
        posterButton.removeAttribute("tabindex");
        posterButton.removeAttribute("aria-label");
      }
    }

    function renderStage(story) {
      stopSyncLoop();
      stageFrames = [];
      stageDots = [];
      activeSceneIndex = -1;
      if (!stage) return;
      stage.innerHTML = "";
      setPlayingState(false);
      if (!story || !story.scenes || !story.scenes.length) {
        modal.classList.remove("has-scenes");
        stage.hidden = true;
        poster.hidden = false;
        return;
      }
      modal.classList.add("has-scenes");
      poster.hidden = true;
      stage.hidden = false;
      story.scenes.forEach(function (scene) {
        const img = document.createElement("img");
        img.className = "story-stage-frame";
        img.src = scene.src;
        img.alt = scene.alt || story.title;
        img.width = 1280;
        img.height = 720;
        img.loading = "eager";
        img.decoding = "async";
        if (typeof img.decode === "function") img.decode().catch(function () {});
        stage.appendChild(img);
        stageFrames.push(img);
      });
      const hitButton = document.createElement("button");
      hitButton.type = "button";
      hitButton.className = "story-stage-hit";
      hitButton.setAttribute("aria-label", "Play or pause " + story.title);
      const playBadge = document.createElement("span");
      playBadge.className = "story-stage-play";
      playBadge.setAttribute("aria-hidden", "true");
      hitButton.appendChild(playBadge);
      hitButton.addEventListener("click", function (event) {
        event.stopPropagation();
        if (!activeStory || !activeStory.audio || !audio) return;
        if (audio.paused || audio.ended) playStoryAudio(audio.ended);
        else audio.pause();
      });
      stage.appendChild(hitButton);
      const progress = document.createElement("div");
      progress.className = "story-stage-progress";
      progress.setAttribute("aria-hidden", "true");
      story.scenes.forEach(function () {
        const seg = document.createElement("span");
        progress.appendChild(seg);
        stageDots.push(seg);
      });
      stage.appendChild(progress);
      setActiveScene(0);
    }

    function setPlayingState(isPlaying) {
      const playing = Boolean(isPlaying);
      if (stage) stage.classList.toggle("is-playing", playing);
      modal.classList.toggle("is-playing", playing);
    }

    function stopStoryAudio() {
      stopSyncLoop();
      setPlayingState(false);
      if (!audio) return;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audio.hidden = true;
    }

    function playStoryAudio(restart) {
      if (!audio || !activeStory || !activeStory.audio) return;
      const needsSrc = audio.getAttribute("src") !== activeStory.audio;
      audio.hidden = false;
      if (needsSrc) {
        audio.src = activeStory.audio;
      } else if (restart) {
        try { audio.currentTime = 0; } catch (_) {}
      }
      syncSceneToAudio();
      const playAttempt = audio.play();
      if (playAttempt && typeof playAttempt.then === "function") {
        playAttempt.then(function () {
          setPlayingState(true);
          startSyncLoop();
        }).catch(function () {
          setPlayingState(false);
          stopSyncLoop();
        });
      }
    }

    if (audio) {
      audio.addEventListener("play", function () {
        setPlayingState(true);
        startSyncLoop();
      });
      audio.addEventListener("playing", function () {
        setPlayingState(true);
        startSyncLoop();
      });
      audio.addEventListener("pause", function () {
        setPlayingState(false);
        stopSyncLoop();
      });
      audio.addEventListener("ended", function () {
        setPlayingState(false);
        stopSyncLoop();
      });
      audio.addEventListener("timeupdate", syncSceneToAudio);
      audio.addEventListener("seeked", syncSceneToAudio);
      audio.addEventListener("loadedmetadata", syncSceneToAudio);
    }

    document.querySelectorAll("[data-story-id]").forEach(function (button) {
      button.addEventListener("click", function () {
        const story = assets.stories.find(function (item) {
          return item.id === button.getAttribute("data-story-id");
        });
        if (!story) return;
        activeStory = story;
        title.textContent = story.title;
        copy.textContent = story.description;
        poster.src = story.poster;
        poster.alt = story.title + " poster";
        videoWrap.innerHTML = "";
        if (!story.audio) stopStoryAudio();
        if (story.audio) {
          setPosterInteractive(!story.scenes || !story.scenes.length, "Play or pause " + story.title);
          note.textContent = isCoarsePointer ? "Tap the scene to pause or play." : "Click the scene to pause or play.";
        } else if (story.status === "published" && story.video) {
          setPosterInteractive(false);
          const video = document.createElement("video");
          video.controls = true;
          video.playsInline = true;
          video.preload = "metadata";
          video.src = story.video;
          videoWrap.appendChild(video);
          note.textContent = "";
        } else {
          setPosterInteractive(false);
          note.textContent = "Preview. The film is not published yet.";
        }
        if (typeof modal.showModal === "function" && !modal.open) modal.showModal();
        renderStage(story);
        if (story.audio) playStoryAudio(true);
        track("story_open", { story_id: story.id, story_status: story.status });
      });
    });

    if (posterButton) {
      const toggleAudioPlayback = function () {
        if (!activeStory || !activeStory.audio || !audio) return;
        if (audio.paused || audio.ended) playStoryAudio(audio.ended);
        else audio.pause();
      };
      posterButton.addEventListener("click", toggleAudioPlayback);
      posterButton.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          toggleAudioPlayback();
        }
      });
    }

    modal.querySelector("[data-story-close]").addEventListener("click", function () {
      modal.close();
    });
    modal.addEventListener("close", function () {
      if (modal.open) return;
      stopStoryAudio();
    });
  }

  function setupTracking() {
    document.querySelectorAll("[data-track]").forEach(function (el) {
      el.addEventListener("click", function () {
        track(el.getAttribute("data-track"), {
          link_url: el.getAttribute("href") || "",
          link_text: (el.textContent || "").trim()
        });
      });
    });

    const marks = [25, 50, 75, 100];
    const seen = {};
    window.addEventListener("scroll", function () {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0) return;
      const depth = Math.round((window.scrollY / max) * 100);
      marks.forEach(function (mark) {
        if (depth >= mark && !seen[mark]) {
          seen[mark] = true;
          track("scroll_depth", { percent: mark });
        }
      });
    }, { passive: true });
  }

  function updatePrice() {
    const nodes = {
      app: document.querySelectorAll(".js-app-price"),
      premium: document.querySelectorAll(".js-premium-price"),
      note: document.querySelectorAll(".js-price-note")
    };
    fetch("https://ipapi.co/json/")
      .then(function (response) { return response.json(); })
      .then(function (data) {
        const usd = data && data.currency === "USD";
        nodes.app.forEach(function (el) { el.textContent = usd ? "$4.99" : "£4.99"; });
        nodes.premium.forEach(function (el) { el.textContent = usd ? "$1.99" : "£1.99"; });
        nodes.note.forEach(function (el) {
          el.textContent = usd
            ? "$4.99 one-time · Optional Premium from $1.99/month"
            : "£4.99 one-time · Optional Premium from £1.99/month";
        });
      })
      .catch(function () {});
  }

  function setupMotion() {
    if (reduceMotion || typeof window.gsap === "undefined" || typeof window.ScrollTrigger === "undefined") {
      document.querySelectorAll(".work-slide").forEach(function (slide, index) {
        if (index === 0) slide.classList.add("is-active");
      });
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    const heroImg = document.querySelector(".hero-media img");
    if (heroImg) {
      gsap.fromTo(heroImg, { scale: 1.08 }, {
        scale: 1.16,
        ease: "none",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
      });
    }

    if (document.querySelector(".wall-core, .hero-copy")) {
      gsap.from(".wall-intro > .wall-logo, .wall-intro > h1, .wall-intro > .wall-secondary, .wall-intro > .wall-support, .hero-copy > *", {
        y: 24,
        opacity: 0,
        duration: 0.9,
        stagger: 0.12,
        ease: "power2.out"
      });
    }

    const work = document.querySelector(".work-pin");
    const slides = gsap.utils.toArray(".work-slide");
    if (work && slides.length) {
      function workSlideUsesDesktopText(slide) {
        return desktopMq.matches && slide.classList.contains("has-desktop-text");
      }

      work.classList.add("work-motion");
      slides.forEach(function (slide, index) {
        const image = slide.querySelector("img");
        const caption = slide.querySelector(".work-line");
        const desktopText = workSlideUsesDesktopText(slide);
        const startScale = desktopText ? 1.04 : 1.16;
        const transformOrigin = desktopText ? "50% 50%" : "50% 45%";
        gsap.set(slide, { opacity: index === 0 ? 1 : 0 });
        if (caption) {
          if (desktopText) gsap.set(caption, { opacity: 0 });
          else gsap.set(caption, { opacity: index === 0 ? 1 : 0 });
        }
        if (image) gsap.set(image, { scale: startScale, transformOrigin: transformOrigin });
      });

      const hold = 0.56;
      const dissolve = 0.4;
      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: work,
          start: "top top",
          end: function () {
            return desktopMq.matches ? "+=330%" : "+=265%";
          },
          pin: true,
          pinSpacing: true,
          scrub: 1.15,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onRefresh: function (self) {
            if (self.pin) self.pin.style.width = "100%";
          }
        }
      });

      slides.forEach(function (slide, index) {
        const image = slide.querySelector("img");
        const desktopText = workSlideUsesDesktopText(slide);
        const startScale = desktopText ? 1.04 : 1.16;
        const endScale = desktopText ? 1.0 : 1.06;
        const transformOrigin = desktopText ? "50% 50%" : "50% 45%";
        const at = index * (hold + dissolve);
        if (image) {
          timeline.fromTo(image, { scale: startScale, transformOrigin: transformOrigin }, { scale: endScale, transformOrigin: transformOrigin, duration: hold + dissolve }, at);
        }
        if (index === 0) return;
        const caption = slide.querySelector(".work-line");
        const previousCaption = slides[index - 1].querySelector(".work-line");
        const previousDesktopText = workSlideUsesDesktopText(slides[index - 1]);
        timeline.fromTo(slide, { opacity: 0 }, { opacity: 1, duration: dissolve }, at);
        timeline.to(slides[index - 1], { opacity: 0, duration: dissolve }, at);
        if (previousCaption && !previousDesktopText) {
          timeline.to(previousCaption, { opacity: 0, duration: dissolve * 0.4 }, at);
        }
        if (caption && !desktopText) {
          timeline.fromTo(caption, { opacity: 0 }, { opacity: 1, duration: dissolve * 0.4 }, at + dissolve * 0.6);
        }
      });
    }

    document.querySelectorAll("[data-count]").forEach(function (el) {
      const end = Number(el.getAttribute("data-count"));
      const state = { value: 0 };
      ScrollTrigger.create({
        trigger: el,
        start: "top 80%",
        once: true,
        onEnter: function () {
          gsap.to(state, {
            value: end,
            duration: 1.4,
            ease: "power2.out",
            onUpdate: function () {
              el.textContent = Math.round(state.value);
            }
          });
        }
      });
    });

    const path = document.querySelector(".journey-path");
    if (path) {
      const length = path.getTotalLength();
      path.style.strokeDasharray = String(length);
      path.style.strokeDashoffset = String(length);
      gsap.to(path, {
        strokeDashoffset: 0,
        ease: "none",
        scrollTrigger: { trigger: ".reflect", start: "top 60%", end: "bottom 70%", scrub: true }
      });
    }

    gsap.from(".discover .phone", {
      y: 40,
      opacity: 0.2,
      duration: 1,
      scrollTrigger: { trigger: ".discover", start: "top 70%" }
    });

    gsap.from(".promise li", {
      y: 16,
      opacity: 0,
      stagger: 0.18,
      duration: 0.7,
      scrollTrigger: { trigger: ".promise", start: "top 85%" }
    });

    const closeImg = document.querySelector(".closing .full-bleed img");
    if (closeImg) {
      gsap.fromTo(closeImg, { scale: 1.08 }, {
        scale: 1,
        ease: "none",
        scrollTrigger: { trigger: ".closing", start: "top bottom", end: "bottom top", scrub: true }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    applyAssets();
    setupNav();
    setupStories();
    setupTracking();
    updatePrice();
    setupMotion();
    if (window.location.hash) {
      const target = document.querySelector(window.location.hash);
      if (target) {
        window.setTimeout(function () {
          target.scrollIntoView();
        }, 50);
      }
    }
  });
})();
