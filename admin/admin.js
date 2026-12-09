/*
  Site admin: edits content/works.json and the images in the GitHub repository.
  Each Publish is one commit; the deploy workflow then updates the live site.
*/
const CONFIG = {
  owner: "blessb15",
  repo: "blake-eats-paint",
  branch: "main",
  contentPath: "content/works.json",
  fullSize: 2400,   // longest side of uploaded images, in pixels
  thumbSize: 900,   // longest side of grid thumbnails
};

{
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const slug = (s) => String(s).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  const TOKEN_KEY = "site-admin-token";
  const API = `https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}`;

  let token = null;
  let data = null;          // content being edited
  let original = "";        // works.json as last loaded or published
  let contentSha = null;    // blob sha of works.json at load, to detect edits made elsewhere
  let busy = false;
  const pending = new Map();  // repo path -> Blob, for images not yet published
  const previews = new Map(); // repo path -> object URL
  const openKeys = new Set(); // which work editors are open

  // ---------- storage (may be unavailable) ----------
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
    del: (k) => { try { localStorage.removeItem(k); } catch {} },
  };

  // ---------- GitHub API ----------
  async function gh(path, { method = "GET", body, raw = false } = {}) {
    const res = await fetch(path.startsWith("http") ? path : API + path, {
      method,
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: raw ? "application/vnd.github.raw" : "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      let detail = "";
      try { detail = (await res.json()).message || ""; } catch {}
      const err = new Error(detail || `GitHub returned ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return raw ? res.blob() : res.json();
  }

  const b64ToText = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
  const blobToB64 = (blob) => new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1]);
    r.onerror = () => fail(r.error);
    r.readAsDataURL(blob);
  });

  // ---------- content model ----------
  function normalize(json) {
    const d = JSON.parse(json);
    d.hero = d.hero || null;
    d.works = (d.works || []).map((w) => ({
      ...w,
      details: Array.isArray(w.details) ? w.details : [],
      images: (w.images || []).map((i) => (typeof i === "string" ? { src: i } : i)),
      _k: uid(),
    }));
    return d;
  }

  function serialize(d) {
    const clean = {
      hero: d.hero,
      works: d.works.map(({ _k, _new, ...w }) => ({ ...w, details: w.details.filter((l) => l.trim()) })),
    };
    return JSON.stringify(clean, null, 2) + "\n";
  }

  function paths(d) {
    const s = new Set();
    if (d.hero?.src) s.add(d.hero.src);
    for (const w of d.works) for (const i of w.images) { s.add(i.src); if (i.thumb) s.add(i.thumb); }
    return s;
  }

  const dirty = () => data && serialize(data) !== original;

  // ---------- images ----------
  async function decode(file) {
    try { return await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch {
      const img = new Image();
      img.src = URL.createObjectURL(file);
      await img.decode();
      return img;
    }
  }

  async function shrink(source, max, quality) {
    const w0 = source.width, h0 = source.height;
    const k = Math.min(1, max / Math.max(w0, h0));
    const w = Math.round(w0 * k), h = Math.round(h0 * k);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, w, h);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", quality));
    if (!blob) throw new Error("This image could not be converted.");
    return { blob, w, h };
  }

  function stage(path, blob) {
    pending.set(path, blob);
    previews.set(path, URL.createObjectURL(blob));
  }

  const src = (path) => previews.get(path) || "../" + path;

  // Images published but not yet deployed: fetch them from GitHub instead
  document.addEventListener("error", async (e) => {
    const img = e.target;
    if (img.tagName !== "IMG" || !img.dataset.path || img.dataset.tried) return;
    img.dataset.tried = "1";
    try {
      const blob = await gh(`/contents/${img.dataset.path.split("/").map(encodeURIComponent).join("/")}?ref=${CONFIG.branch}`, { raw: true });
      previews.set(img.dataset.path, URL.createObjectURL(blob));
      img.src = previews.get(img.dataset.path);
    } catch {}
  }, true);

  // ---------- rendering ----------
  const pic = (path, alt = "") => path ? `<img src="${esc(src(path))}" data-path="${esc(path)}" alt="${esc(alt)}" loading="lazy">` : `<span class="noimg"></span>`;

  function renderHero() {
    $("hero-pic").innerHTML = data.hero?.src ? pic(data.hero.src, "Current hero image") : `<p class="hint">No hero image yet.</p>`;
    $("hero-alt").value = data.hero?.alt || "";
  }

  function workHTML(w) {
    const first = w.images[0];
    const tag = !w.images.length ? `<span class="tag bad">No images</span>` : w._new ? `<span class="tag new">New</span>` : `<span class="tag">${w.images.length} image${w.images.length > 1 ? "s" : ""}</span>`;
    return `<details class="work" data-k="${w._k}" ${openKeys.has(w._k) ? "open" : ""}>
      <summary>${pic(first && (first.thumb || first.src))}
        <span><span class="t">${esc(w.title || "Untitled")}</span><br><span class="d">${esc(w.details.join(", ")) || "&nbsp;"}</span></span>
        ${tag}</summary>
      <div class="editor">
        <div class="two">
          <div><label for="t-${w._k}">Title</label><input type="text" id="t-${w._k}" data-f="title" value="${esc(w.title)}"></div>
          <div><label for="d-${w._k}">Details, one per line (year, medium, size…)</label><textarea id="d-${w._k}" data-f="details">${esc(w.details.join("\n"))}</textarea></div>
        </div>
        <div class="pics">${w.images.map((im, i) => `
          <div class="pic">${pic(im.thumb || im.src, `Image ${i + 1}`)}${i === 0 ? `<span class="first">Thumbnail</span>` : ""}
            <div class="tools">
              <button type="button" data-act="left" data-i="${i}" aria-label="Move image ${i + 1} earlier" ${i === 0 ? "disabled" : ""}>←</button>
              <button type="button" data-act="remove" data-i="${i}" aria-label="Remove image ${i + 1}">×</button>
              <button type="button" data-act="right" data-i="${i}" aria-label="Move image ${i + 1} later" ${i === w.images.length - 1 ? "disabled" : ""}>→</button>
            </div>
          </div>`).join("")}
        </div>
        <div class="actions">
          <label class="file">Add images<input type="file" accept="image/*" multiple data-act="add"></label>
          <button type="button" class="danger" data-act="delete">Delete this work</button>
        </div>
      </div>
    </details>`;
  }

  function render() {
    renderHero();
    $("work-count").textContent = `(${data.works.length})`;
    $("works").innerHTML = data.works.length ? data.works.map(workHTML).join("") : `<p class="hint">No works yet. Add one to get started.</p>`;
    updateBar();
  }

  function updateBar(msg, kind) {
    const bar = $("bar");
    bar.className = "bar" + (kind ? " " + kind : "");
    const show = !!msg || dirty();
    bar.hidden = !show;
    $("bar-msg").textContent = msg || "You have unpublished changes.";
    $("publish").disabled = busy || !dirty();
    $("discard").disabled = busy || !dirty();
    document.body.classList.toggle("busy", busy);
  }

  // ---------- loading ----------
  async function load() {
    $("load-msg").textContent = "Loading…";
    $("load-msg").className = "msg";
    const file = await gh(`/contents/${CONFIG.contentPath}?ref=${CONFIG.branch}`);
    contentSha = file.sha;
    data = normalize(b64ToText(file.content));
    original = serialize(data);
    pending.clear();
    $("load-msg").textContent = "";
    render();
  }

  async function signIn(t) {
    token = t;
    const repo = await gh("");
    if (!repo.permissions?.push) {
      const err = new Error("This token can read the repository but not change it. Give it Contents: Read and write.");
      err.status = 403;
      throw err;
    }
    store.set(TOKEN_KEY, t);
    $("signin").hidden = true;
    $("app").hidden = false;
    $("signout").hidden = false;
    await load();
  }

  function showSignIn(msg) {
    token = null;
    $("app").hidden = true;
    $("signout").hidden = true;
    $("bar").hidden = true;
    $("signin").hidden = false;
    $("signin-msg").textContent = msg || "";
    $("signin-msg").className = "msg error";
  }

  // ---------- editing ----------
  const workOf = (el) => data.works.find((w) => w._k === el.closest(".work")?.dataset.k);

  $("works").addEventListener("toggle", (e) => {
    const k = e.target.dataset?.k;
    if (!k) return;
    e.target.open ? openKeys.add(k) : openKeys.delete(k);
  }, true);

  $("works").addEventListener("input", (e) => {
    const w = workOf(e.target);
    if (!w) return;
    if (e.target.dataset.f === "title") {
      w.title = e.target.value;
      e.target.closest(".work").querySelector(".t").textContent = w.title || "Untitled";
    } else if (e.target.dataset.f === "details") {
      w.details = e.target.value.split("\n");
      e.target.closest(".work").querySelector(".d").textContent = w.details.filter((l) => l.trim()).join(", ");
    }
    updateBar();
  });

  $("works").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b || busy) return;
    const w = workOf(b);
    const i = +b.dataset.i;
    if (b.dataset.act === "left" && i > 0) [w.images[i - 1], w.images[i]] = [w.images[i], w.images[i - 1]];
    else if (b.dataset.act === "right" && i < w.images.length - 1) [w.images[i + 1], w.images[i]] = [w.images[i], w.images[i + 1]];
    else if (b.dataset.act === "remove") w.images.splice(i, 1);
    else if (b.dataset.act === "delete") {
      if (!b.classList.contains("armed")) {
        b.classList.add("armed");
        b.textContent = "Tap again to delete";
        setTimeout(() => { b.classList.remove("armed"); b.textContent = "Delete this work"; }, 4000);
        return;
      }
      data.works = data.works.filter((x) => x !== w);
    }
    render();
  });

  $("works").addEventListener("change", async (e) => {
    if (e.target.dataset.act !== "add") return;
    const w = workOf(e.target);
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    busy = true;
    try {
      for (const [n, f] of files.entries()) {
        updateBar(`Preparing image ${n + 1} of ${files.length}…`);
        const bmp = await decode(f);
        const base = `images/works/${slug(w.id || w.title) || "work"}-${uid()}`;
        const full = await shrink(bmp, CONFIG.fullSize, 0.86);
        const thumb = await shrink(bmp, CONFIG.thumbSize, 0.8);
        stage(base + ".jpg", full.blob);
        stage(base + "-t.jpg", thumb.blob);
        w.images.push({ src: base + ".jpg", thumb: base + "-t.jpg" });
      }
      busy = false;
      render();
    } catch (err) {
      busy = false;
      render();
      updateBar("An image could not be read. Try a JPEG or PNG. " + err.message, "error");
    }
  });

  $("add-work").addEventListener("click", () => {
    const w = { id: "", title: "", details: [], images: [], _k: uid(), _new: true };
    data.works.unshift(w);
    openKeys.add(w._k);
    render();
    $(`t-${w._k}`).focus();
  });

  $("hero-alt").addEventListener("input", (e) => {
    if (!data.hero) data.hero = { src: "", alt: "" };
    data.hero.alt = e.target.value;
    updateBar();
  });

  $("hero-file").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    busy = true;
    updateBar("Preparing image…");
    try {
      const out = await shrink(await decode(f), CONFIG.fullSize, 0.86);
      const path = `images/hero-${uid()}.jpg`;
      stage(path, out.blob);
      data.hero = { src: path, alt: data.hero?.alt || "", width: out.w, height: out.h };
      busy = false;
      render();
    } catch (err) {
      busy = false;
      render();
      updateBar("That image could not be read. Try a JPEG or PNG.", "error");
    }
  });

  // ---------- publishing ----------
  async function publish() {
    const bad = data.works.find((w) => !w.images.length || !w.title.trim());
    if (bad) {
      openKeys.add(bad._k);
      render();
      updateBar(`"${bad.title || "Untitled"}" needs a title and at least one image before publishing.`, "error");
      document.querySelector(`[data-k="${bad._k}"]`)?.scrollIntoView({ block: "center" });
      return;
    }

    // Give new works a link-friendly id from their title
    const taken = new Set(data.works.filter((w) => !w._new).map((w) => w.id));
    for (const w of data.works.filter((x) => x._new)) {
      let id = slug(w.title) || "work", n = 2;
      while (taken.has(id)) id = `${slug(w.title) || "work"}-${n++}`;
      w.id = id;
      taken.add(id);
    }

    busy = true;
    updateBar("Publishing…");
    try {
      const ref = await gh(`/git/ref/heads/${CONFIG.branch}`);
      const head = ref.object.sha;
      const commit = await gh(`/git/commits/${head}`);
      const current = await gh(`/contents/${CONFIG.contentPath}?ref=${head}`);
      if (current.sha !== contentSha) {
        throw Object.assign(new Error("The works list was changed somewhere else since this page loaded. Copy anything you need, then reload the page."), { conflict: true });
      }

      const before = paths(normalize(original));
      const after = paths(data);
      const entries = [];
      const uploads = [...after].filter((p) => pending.has(p));
      for (const [n, p] of uploads.entries()) {
        updateBar(`Uploading image ${n + 1} of ${uploads.length}…`);
        const blob = await gh("/git/blobs", { method: "POST", body: { content: await blobToB64(pending.get(p)), encoding: "base64" } });
        entries.push({ path: p, mode: "100644", type: "blob", sha: blob.sha });
      }
      const json = serialize(data);
      entries.push({ path: CONFIG.contentPath, mode: "100644", type: "blob", content: json });
      for (const p of before) {
        if (!after.has(p) && p.startsWith("images/")) entries.push({ path: p, mode: "100644", type: "blob", sha: null });
      }

      updateBar("Saving…");
      const tree = await gh("/git/trees", { method: "POST", body: { base_tree: commit.tree.sha, tree: entries } });
      const next = await gh("/git/commits", { method: "POST", body: { message: summary(), tree: tree.sha, parents: [head] } });
      await gh(`/git/refs/heads/${CONFIG.branch}`, { method: "PATCH", body: { sha: next.sha } });

      const saved = await gh(`/contents/${CONFIG.contentPath}?ref=${next.sha}`);
      contentSha = saved.sha;
      original = json;
      for (const w of data.works) delete w._new;
      pending.clear();
      busy = false;
      render();
      updateBar("Published. The live site updates automatically in a few minutes.", "ok");
    } catch (err) {
      busy = false;
      render();
      if (err.status === 401) return showSignIn("Your token has expired or was revoked. Sign in with a new one.");
      updateBar(err.conflict ? err.message : `Publishing failed: ${err.message}. Nothing was changed; try again.`, "error");
    }
  }

  function summary() {
    const before = normalize(original);
    const added = data.works.filter((w) => !before.works.some((b) => b.id === w.id)).length;
    const removed = before.works.filter((b) => !data.works.some((w) => w.id === b.id)).length;
    const parts = [];
    if (added) parts.push(`add ${added} work${added > 1 ? "s" : ""}`);
    if (removed) parts.push(`remove ${removed} work${removed > 1 ? "s" : ""}`);
    if (before.hero?.src !== data.hero?.src) parts.push("new hero image");
    const rest = parts.length ? parts.join(", ") : "edit works";
    return `Site admin: ${rest}`;
  }

  $("publish").addEventListener("click", () => !busy && publish());
  $("discard").addEventListener("click", () => {
    if (busy) return;
    data = normalize(original);
    pending.clear();
    render();
  });

  $("signin-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("signin-msg").textContent = "Checking…";
    $("signin-msg").className = "msg";
    try { await signIn($("token").value.trim()); $("token").value = ""; }
    catch (err) {
      showSignIn(err.status === 401 ? "That token wasn't accepted. Check you copied all of it." :
        err.status === 404 ? `That token can't see ${CONFIG.owner}/${CONFIG.repo}. Give it access to that repository.` : err.message);
    }
  });

  $("signout").addEventListener("click", () => {
    if (dirty() && !window.confirm?.("Discard your unpublished changes and sign out?")) return;
    store.del(TOKEN_KEY);
    data = null;
    showSignIn("");
  });

  window.addEventListener("beforeunload", (e) => { if (dirty() || pending.size && busy) { e.preventDefault(); e.returnValue = ""; } });

  // ---------- start ----------
  $("repo-name").textContent = `${CONFIG.owner}/${CONFIG.repo}`;
  const saved = store.get(TOKEN_KEY);
  if (saved) {
    signIn(saved).catch((err) => {
      if (err.status === 401 || err.status === 403 || err.status === 404) { store.del(TOKEN_KEY); showSignIn("Please sign in again."); }
      else { showSignIn(""); $("signin-msg").textContent = `Couldn't reach GitHub: ${err.message}`; }
    });
  } else showSignIn("");
}
