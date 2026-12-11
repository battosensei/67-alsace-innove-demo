/* Mattress information page, all navigation remains client-side. */
(() => {
  "use strict";

  const menu = document.getElementById("main-nav");
  const button = document.querySelector(".menu-button");
  const year = document.getElementById("copyright-year");
  const form = document.getElementById("mattress-quick-form");

  if (year) year.textContent = String(new Date().getFullYear());

  function closeMenu() {
    menu.classList.remove("is-open");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", "Ouvrir le menu");
    document.body.classList.remove("menu-open");
  }

  button.addEventListener("click", () => {
    const opening = !menu.classList.contains("is-open");
    menu.classList.toggle("is-open", opening);
    button.setAttribute("aria-expanded", String(opening));
    button.setAttribute("aria-label", opening ? "Fermer le menu" : "Ouvrir le menu");
    document.body.classList.toggle("menu-open", opening);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target) && !button.contains(event.target)) closeMenu();
  });
  menu.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const fields = new FormData(form);
    const params = new URLSearchParams();
    params.set("prestation", "Nettoyage de matelas");
    params.set("nombreMatelas", String(fields.get("nombre")));
    params.set("formatMatelas", String(fields.get("format")));
    params.set("motifMatelas", String(fields.get("motif")));
    window.location.href = "devis-matelas.html?" + params.toString();
  });
})();


/* Animation illustrative unique : promenade de 8 s, puis fuite devant la vapeur. */
(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches) return;
  const layer = document.createElement("div");
  layer.className = "mite-overlay";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = `<div class="mite-walker"><svg viewBox="0 0 64 52" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="32" cy="30" rx="23" ry="13" fill="#303633" opacity=".13"/>
    <g fill="none" stroke="#705344" stroke-width="2.5" stroke-linecap="round">
      <path class="mite-leg" d="M22 18 L14 9 5 10"/><path class="mite-leg" d="M27 15 L23 4 15 2"/>
      <path class="mite-leg" d="M19 24 L9 20 2 24"/><path class="mite-leg" d="M20 30 L9 33 4 42"/>
      <path class="mite-leg" d="M24 35 L17 45 9 48"/><path class="mite-leg" d="M30 37 L28 48 20 50"/>
      <path class="mite-leg" d="M39 17 L44 7 52 5"/><path class="mite-leg" d="M40 34 L46 43 54 46"/>
    </g><ellipse cx="32" cy="26" rx="19" ry="15" fill="#B99B83" stroke="#705344" stroke-width="1.5"/>
    <ellipse cx="48" cy="26" rx="8" ry="8" fill="#705344"/>
    <path d="M21 21 Q31 15 39 22 M20 27 Q30 21 40 27 M23 33 Q32 27 38 32" fill="none" stroke="#705344" opacity=".48" stroke-width="1.4"/>
    </svg></div><div class="mite-steam">${Array.from({length: 7}, (_,i) => `<span style="left:${i*13}px;top:${18+Math.sin(i*1.7)*16}px"></span>`).join("")}</div>`;
  document.body.append(layer);
  const mite = layer.querySelector(".mite-walker");
  const steam = layer.querySelector(".mite-steam");
  let elapsed = 0, last = null, frame = 0;
  const stop = () => { cancelAnimationFrame(frame); layer.remove(); document.removeEventListener("visibilitychange", visibility); reduced.removeEventListener("change", preference); };
  const preference = () => { if (reduced.matches) stop(); };
  const visibility = () => { cancelAnimationFrame(frame); last = null; if (!document.hidden) frame = requestAnimationFrame(tick); };
  function position(t) {
    const w = Math.max(100, innerWidth - 80), h = Math.max(90, innerHeight - 130);
    return [12 + w*(.12 + .64*t + .055*Math.sin(t*15)), 65 + h*(.42 + .17*Math.sin(t*8) + .04*Math.sin(t*19))];
  }
  function tick(now) {
    if (document.hidden) { last = null; return; }
    if (last !== null) elapsed += now-last;
    last = now;
    if (elapsed >= 10000) { stop(); return; }
    const t = Math.min(1, elapsed/8000);
    let [x,y] = position(t);
    const [nx,ny] = position(t+.001);
    let angle = Math.atan2(ny-y,nx-x)*180/Math.PI;
    if (elapsed >= 8000) {
      const u = (elapsed-8000)/2000;
      const flee = Math.max(0,(u-.17)/.83);
      x += (innerWidth-x+100)*flee*flee;
      y -= 70*flee;
      angle = -12;
      steam.style.transform = `translate(${x-145-35*(1-u)}px, ${y-22}px)`;
      steam.style.opacity = String(Math.min(1,u*7,(1-u)*5));
      steam.querySelectorAll("span").forEach((p,i) => { p.style.transform = `translate(${18*Math.sin(u*9+i)}px, ${8*Math.sin(u*10+i)}px) scale(${.7+u*.6})`; });
    }
    mite.style.transform = `translate(${x}px, ${y}px) rotate(${angle}deg)`;
    frame = requestAnimationFrame(tick);
  }
  document.addEventListener("visibilitychange", visibility);
  reduced.addEventListener("change", preference);
  if (!document.hidden) frame = requestAnimationFrame(tick);
})();
