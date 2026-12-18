(() => {
  "use strict";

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
