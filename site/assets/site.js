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
