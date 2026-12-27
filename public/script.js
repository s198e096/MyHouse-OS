// MyHouse OS marketing site — nameplate-panel direction (Linear/Stripe craft bar).
// Single authored motion grammar: scroll-reveal fade+rise, which the Systems
// panel-card's scan/field-in sequence is built from. No other scripted effects.

(function () {
  "use strict";

  // CSS gates the reveal/capture-card animation behind html.js so content is
  // fully visible with no transition if script never runs.
  document.documentElement.classList.add("js");

  // The web app (src/) now lives at /app on this same site — the landing
  // page took over "/" as the homepage. Relative, not the full origin, so
  // this keeps working regardless of which domain ends up serving it.
  var APP_URL = "/app/";

  document.querySelectorAll(".js-cta").forEach(function (el) {
    var intent = el.getAttribute("data-cta");
    el.setAttribute("href", intent === "signup" ? APP_URL + "?mode=signup" : APP_URL);
  });

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // mobile nav toggle
  var toggle = document.getElementById("navToggle");
  var links = document.getElementById("navLinks");
  if (toggle && links) {
    toggle.addEventListener("click", function () {
      var open = links.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    links.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        links.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Stamp-in reveal. Visibility never depends on an async IntersectionObserver
  // callback landing in time: anything already within (or just past) the
  // current viewport is marked visible synchronously at load, so a tool that
  // expands the viewport to the full page height before capturing (no real
  // scrolling occurs) reveals everything at once instead of racing a stuck
  // mid-fade state. Only genuinely below-the-fold content reveals on scroll.
  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) {
      el.classList.add("is-visible");
    });
  } else {
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var toObserve = [];
    revealEls.forEach(function (el) {
      if (el.getBoundingClientRect().top < vh * 1.05) {
        el.classList.add("is-visible");
      } else {
        toObserve.push(el);
      }
    });

    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -4% 0px" }
    );
    toObserve.forEach(function (el) {
      io.observe(el);
    });

    // Failsafe: never leave content permanently hidden if the observer stalls,
    // or if a capture renders content beyond the real viewport without ever
    // scrolling it (window.innerHeight never changes, so IntersectionObserver
    // never fires for below-fold elements). Not gated on the "load" event: an
    // automated capture can screenshot before "load" fires at all.
    setTimeout(function () {
      revealEls.forEach(function (el) {
        el.classList.add("is-visible");
      });
    }, 250);
  }
})();
