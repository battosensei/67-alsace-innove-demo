/* 67 Alsace innove - navigation et emplacement de la future vidéo nuisibles. */
(function () {
  "use strict";
  const button = document.querySelector(".menu-button");
  const menu = document.getElementById("main-nav");
  const year = document.getElementById("copyright-year");
  if (year) year.textContent = new Date().getFullYear();
  if (button && menu) {
    const close = () => {
      menu.classList.remove("is-open");
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-label", "Ouvrir le menu");
      document.body.classList.remove("menu-open");
    };
    button.addEventListener("click", () => {
      const open = !menu.classList.contains("is-open");
      menu.classList.toggle("is-open", open);
      button.setAttribute("aria-expanded", String(open));
      button.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
      document.body.classList.toggle("menu-open", open);
    });
    menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", close));
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") close(); });
    document.addEventListener("click", (ev) => {
      if (!button.contains(ev.target) && !menu.contains(ev.target)) close();
    });
  }
  // When the customer supplies media/nuisibles-intervention-8s.mp4, switch
  // data-video-ready to true on the frame in nuisibles.html.
  const slot = document.querySelector("[data-video-ready]");
  if (slot && slot.dataset.videoReady === "true") {
    const video = slot.querySelector("video");
    const fallback = slot.querySelector(".pest-video-fallback");
    if (video && fallback) {
      fallback.hidden = true;
      video.src = video.dataset.src;
      video.hidden = false;
      video.load();
    }
  }
})();
