(async () => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const grid = $("work"), viewer = $("viewer"), track = $("track");
  const caption = $("caption"), count = $("count"), steps = $("steps");
  const prev = $("prev"), next = $("next"), close = $("close");

  let current = null;   // the work open in the carousel
  let index = 0;        // which of its images is showing
  let pushed = false;   // whether opening added a history entry
  let lastThumb = null; // thumbnail to return focus to

  // Content: hero and works, edited in the admin page (admin/) or by hand in content/works.json
  let WORKS = [], hero = null;
  try {
    const res = await fetch("content/works.json", { cache: "no-cache" });
    const data = await res.json();
    WORKS = (data.works || []).map((w) => ({ ...w, images: (w.images || []).map((i) => typeof i === "string" ? { src: i } : i) }))
      .filter((w) => w.images.length);
    hero = data.hero;
  } catch (e) {
    grid.innerHTML = '<p class="muted">The work could not be loaded. Please refresh the page.</p>';
  }

  if (hero && hero.src) {
    const size = hero.width && hero.height ? ` width="${+hero.width}" height="${+hero.height}"` : "";
    $("hero").innerHTML = `<img src="${esc(hero.src)}" alt="${esc(hero.alt || "")}"${size}>`;
  } else $("hero").remove();

  // Home grid, in a new random order on every visit
  const shuffled = WORKS.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  if (WORKS.length) grid.innerHTML = shuffled.map((w) =>
    `<a href="#${esc(w.id)}" data-id="${esc(w.id)}"><img src="${esc(w.images[0].thumb || w.images[0].src)}" alt="${esc(w.alt || w.title)}" loading="lazy"></a>`
  ).join("");

  // Carousel
  function open(work) {
    current = work;
    index = 0;
    track.innerHTML = work.images.map((im, i) =>
      `<div class="slide"><img src="${esc(im.src)}" alt="${esc((work.alt || work.title) + (work.images.length > 1 ? ` – image ${i + 1} of ${work.images.length}` : ""))}"></div>`
    ).join("");
    caption.innerHTML = `<b>${esc(work.title)}</b><br>${(work.details || []).map(esc).join("<br>")}`;
    steps.hidden = work.images.length < 2;
    viewer.hidden = false;
    document.body.classList.add("locked");
    track.scrollLeft = 0;
    update();
    viewer.focus();
  }

  function shut() {
    if (!current) return;
    current = null;
    viewer.hidden = true;
    track.innerHTML = "";
    document.body.classList.remove("locked");
    if (lastThumb) lastThumb.focus({ preventScroll: true });
  }

  function update() {
    if (!current) return;
    const n = current.images.length;
    count.textContent = `(${index + 1} of ${n})`;
    prev.disabled = index === 0;
    next.disabled = index === n - 1;
  }

  function go(i) {
    if (!current) return;
    i = Math.max(0, Math.min(current.images.length - 1, i));
    track.children[i].scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }

  // Keep the counter in step with swipes and scrolling
  track.addEventListener("scroll", () => {
    const i = Math.round(track.scrollLeft / track.clientWidth);
    if (i !== index) { index = i; update(); }
  }, { passive: true });

  prev.addEventListener("click", () => go(index - 1));
  next.addEventListener("click", () => go(index + 1));
  close.addEventListener("click", () => leave());

  // Click the image for the next one; click the empty space around it to close
  track.addEventListener("click", (e) => {
    if (e.target.tagName === "IMG") {
      if (index < current.images.length - 1) go(index + 1); else leave();
    } else leave();
  });

  document.addEventListener("keydown", (e) => {
    if (!current) return;
    if (e.key === "Escape") leave();
    else if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
  });

  // Each work has its own link (#work-id); the browser back button closes the carousel
  grid.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-id]");
    if (!a) return;
    e.preventDefault();
    lastThumb = a;
    pushed = true;
    location.hash = a.dataset.id;
  });

  function leave() {
    if (pushed) { pushed = false; history.back(); }
    else {
      history.replaceState(null, "", location.pathname + location.search);
      shut();
    }
  }

  function route() {
    const id = location.hash.slice(1);
    const work = WORKS.find((w) => w.id === id);
    if (work) open(work);
    else {
      pushed = false;
      shut();
      if (id === "work") grid.scrollIntoView();
    }
  }
  window.addEventListener("hashchange", route);
  route();
})();
