(() => {
  "use strict";

  // Model diagrams play only while on screen, and stay still for readers who ask for less motion.
  const diagrams = [...document.querySelectorAll("[data-model] svg")];
  if (diagrams.length) {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const visible = new Set();
    const update = () => {
      for (const svg of diagrams) {
        if (still.matches) {
          svg.pauseAnimations();
          svg.setCurrentTime(svg.dataset.still ? Number(svg.dataset.still) : 0);
        } else if (visible.has(svg)) {
          svg.unpauseAnimations();
        } else {
          svg.pauseAnimations();
        }
      }
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      update();
    }, { threshold: 0.2 });
    diagrams.forEach(svg => observer.observe(svg));
    still.addEventListener("change", update);
    update();
  }

  // The question stage steps through the histology on its own until the reader picks a step.
  const stage = document.querySelector("[data-stage]");
  if (stage) {
    const tabs = [...stage.querySelectorAll('[role="tab"]')];
    const panels = tabs.map(tab => document.getElementById(tab.getAttribute("aria-controls")));
    const seconds = Number(stage.dataset.stepSeconds) || 8;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    stage.style.setProperty("--q-step", `${seconds}s`);
    let current = 0;
    let auto = !still.matches;
    let inView = false;
    let timer = null;
    const svgs = panel => [...panel.querySelectorAll("svg")];
    const play = () => {
      clearTimeout(timer);
      const tab = tabs[current];
      tab.classList.remove("is-running");
      panels.forEach((panel, index) => {
        for (const svg of svgs(panel)) {
          if (index !== current || !inView) svg.pauseAnimations();
          else if (still.matches) { svg.pauseAnimations(); svg.setCurrentTime(Number(svg.dataset.still) || 0); }
          else { svg.setCurrentTime(0); svg.unpauseAnimations(); }
        }
      });
      if (auto && inView && !still.matches) {
        void tab.offsetWidth;
        tab.classList.add("is-running");
        timer = setTimeout(() => show((current + 1) % tabs.length), seconds * 1000);
      }
    };
    const show = index => {
      current = index;
      tabs.forEach((tab, i) => {
        const on = i === index;
        tab.setAttribute("aria-selected", String(on));
        tab.tabIndex = on ? 0 : -1;
        if (!on) tab.classList.remove("is-running");
        panels[i].hidden = !on;
      });
      play();
    };
    const pick = index => { auto = false; show(index); };
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => pick(i));
      tab.addEventListener("keydown", event => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const next = (i + step + tabs.length) % tabs.length;
        pick(next);
        tabs[next].focus();
      });
    });
    new IntersectionObserver(entries => {
      const visible = entries[entries.length - 1].isIntersecting;
      if (visible !== inView) { inView = visible; play(); }
    }, { threshold: 0.35 }).observe(stage);
    still.addEventListener("change", () => { if (still.matches) auto = false; play(); });
    show(0);
  }

  // Click a histology picture to see it larger.
  const pictures = document.querySelectorAll("img[data-zoom]");
  if (pictures.length) {
    const box = document.createElement("div");
    box.className = "lightbox";
    box.hidden = true;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Enlarged picture");
    const image = document.createElement("img");
    const caption = document.createElement("p");
    const close = document.createElement("button");
    close.type = "button";
    close.className = "lightbox-close";
    close.textContent = "Close";
    box.append(close, image, caption);
    document.body.append(box);
    let opener = null;
    const hide = () => {
      box.hidden = true;
      document.body.classList.remove("has-lightbox");
      if (opener) opener.focus();
    };
    for (const picture of pictures) {
      picture.tabIndex = 0;
      picture.setAttribute("role", "button");
      const open = () => {
        opener = picture;
        image.src = picture.currentSrc || picture.src;
        image.alt = picture.alt;
        caption.textContent = picture.alt;
        const natural = picture.naturalWidth || Number(picture.getAttribute("width"));
        image.style.width = `min(92vw, ${Math.round(natural * 1.8)}px)`;
        box.hidden = false;
        document.body.classList.add("has-lightbox");
        close.focus();
      };
      picture.addEventListener("click", open);
      picture.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      });
    }
    box.addEventListener("click", event => {
      if (event.target !== image) hide();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !box.hidden) hide();
    });
  }
})();
