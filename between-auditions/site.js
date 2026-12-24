(function () {
  const nav = document.querySelector(".site-nav");
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (nav) {
    const onScroll = function () { nav.classList.toggle("is-solid", window.scrollY > 24); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }
  const homepageNav = !!document.querySelector('script[src*="cinematic.js"]');
  if (toggle && links && !homepageNav) {
    toggle.addEventListener("click", function () {
      const open = links.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  const frames = document.querySelector("[data-ba-frames]");
  if (frames && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        frames.classList.toggle("is-live", entry.isIntersecting);
      });
    }, { threshold: 0.35 });
    observer.observe(frames);
  }

  if (window.ATStories && document.body.hasAttribute("data-ba-page")) {
    window.ATStories.track("between_auditions_visit", { page: document.body.getAttribute("data-ba-page") });
  }
})();
