(() => {
  "use strict";

  // Step-by-step section: the step in the middle of the viewport picks the picture on the right.
  const steps = document.querySelector("[data-steps]");
  if (steps) {
    const items = [...steps.querySelectorAll("[data-step]")];
    const stages = [...steps.querySelectorAll("[data-stage]")];
    const show = index => {
      items.forEach(item => item.classList.toggle("is-active", Number(item.dataset.step) === index));
      stages.forEach(stage => stage.classList.toggle("is-active", Number(stage.dataset.stage) === index));
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) show(Number(entry.target.dataset.step));
      }
    }, { rootMargin: "-45% 0px -45% 0px" });
    for (const item of items) {
      observer.observe(item);
      item.addEventListener("click", () => show(Number(item.dataset.step)));
      item.addEventListener("focus", () => show(Number(item.dataset.step)));
    }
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
