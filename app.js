(() => {
  const appEl = document.getElementById("app");
  const statsBadge = document.getElementById("statsBadge");
  const searchInput = document.getElementById("searchInput");
  const toolbarEl = document.getElementById("toolbar");
  const breadcrumbEl = document.getElementById("breadcrumb");
  const albumMetaBadge = document.getElementById("albumMetaBadge");
  const backBtn = document.getElementById("backBtn");
  const copyFolderBtn = document.getElementById("copyFolderBtn");
  const copyAllBtn = document.getElementById("copyAllBtn");
  const homeLink = document.getElementById("homeLink");
  const toastEl = document.getElementById("toast");

  const lightboxEl = document.getElementById("lightbox");
  const lightboxBackdrop = document.getElementById("lightboxBackdrop");
  const lightboxTitle = document.getElementById("lightboxTitle");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxUrl = document.getElementById("lightboxUrl");
  const lightboxCopyBtn = document.getElementById("lightboxCopyBtn");
  const lightboxOpenBtn = document.getElementById("lightboxOpenBtn");
  const lightboxCloseBtn = document.getElementById("lightboxCloseBtn");
  const lightboxPrev = document.getElementById("lightboxPrev");
  const lightboxNext = document.getElementById("lightboxNext");

  let manifest = null;
  let currentAlbum = null;
  let lightboxImages = [];
  let lightboxIndex = -1;
  let toastTimer = null;

  function encodePath(relPath) {
    return relPath.split("/").map(encodeURIComponent).join("/");
  }

  function getRawUrl(relPath) {
    return `https://raw.githubusercontent.com/${manifest.repo}/${manifest.branch}/${encodePath(relPath)}`;
  }

  function getFolderRawUrl(relPath) {
    return `${getRawUrl(relPath)}/`;
  }

  function getPreviewUrl(relPath) {
    return `./${encodePath(relPath)}`;
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 1800);
  }

  async function copyText(text, successMsg = "Raw link disalin!") {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
      showToast(successMsg);
    }
  }

  function getRangeInfo(images) {
    if (!images || images.length === 0) {
      return { isSequential: false, label: "kosong" };
    }
    const numbered = images.filter((img) => !/^cover\./i.test(img.name));
    const hasCover = numbered.length !== images.length;
    const isSequential =
      numbered.length > 0 &&
      numbered.every((img, idx) => img.name === `${idx + 1}.webp`);
    if (isSequential) {
      return {
        isSequential: true,
        label: hasCover ? `1–${numbered.length}.webp + cover` : `1–${numbered.length}.webp`,
      };
    }
    return { isSequential: false, label: "non-sequential" };
  }

  function findAlbumById(albumId) {
    for (const section of manifest.sections) {
      for (const album of section.albums) {
        if (album.id === albumId) {
          return { section, album };
        }
      }
    }
    return null;
  }

  function renderHome(query = "") {
    currentAlbum = null;
    toolbarEl.hidden = true;
    const q = query.trim().toLowerCase();

    const fragment = document.createDocumentFragment();
    let visibleAlbums = 0;

    for (const section of manifest.sections) {
      const matchedAlbums = section.albums.filter((album) => {
        if (!q) return true;
        if (section.name.toLowerCase().includes(q)) return true;
        if (album.name.toLowerCase().includes(q)) return true;
        return album.images.some((img) => img.name.toLowerCase().includes(q));
      });

      if (matchedAlbums.length === 0) continue;
      visibleAlbums += matchedAlbums.length;

      const sectionEl = document.createElement("section");
      sectionEl.className = "section";

      const headerEl = document.createElement("div");
      headerEl.className = "section-header";
      headerEl.innerHTML = `
        <h2 class="section-title">${escapeHtml(section.name)}</h2>
        <span class="section-meta">${matchedAlbums.length} folder · ${matchedAlbums.reduce((s, a) => s + a.count, 0)} foto</span>
      `;
      sectionEl.appendChild(headerEl);

      const gridEl = document.createElement("div");
      gridEl.className = "album-grid";

      for (const album of matchedAlbums) {
        const range = getRangeInfo(album.images);
        const card = document.createElement("article");
        card.className = "album-card";

        const openBtn = document.createElement("button");
        openBtn.type = "button";
        openBtn.className = "album-open-btn";
        openBtn.innerHTML = `
          <div class="album-thumb">
            <img src="${getPreviewUrl(album.cover)}" alt="${escapeHtml(album.name)}" loading="lazy" decoding="async" />
          </div>
          <div class="album-info">
            <span class="album-name" title="${escapeHtml(album.name)}">${escapeHtml(album.name)}</span>
            <div class="album-meta-row">
              <span class="album-count">${album.count} foto</span>
              <span class="range-badge ${range.isSequential ? "" : "warn"}">${escapeHtml(range.label)}</span>
            </div>
          </div>
        `;
        openBtn.addEventListener("click", () => {
          window.location.hash = `album/${encodeURIComponent(album.id)}`;
        });

        const actions = document.createElement("div");
        actions.className = "album-actions";

        const copyNameBtn = document.createElement("button");
        copyNameBtn.type = "button";
        copyNameBtn.className = "btn btn-outline btn-sm";
        copyNameBtn.textContent = "Copy Folder";
        copyNameBtn.addEventListener("click", () => {
          copyText(getFolderRawUrl(album.path), `Folder URL disalin: ${album.name}`);
        });

        const copyLinksBtn = document.createElement("button");
        copyLinksBtn.type = "button";
        copyLinksBtn.className = "btn btn-primary btn-sm";
        copyLinksBtn.textContent = "Copy Links";
        copyLinksBtn.addEventListener("click", () => {
          const urls = album.images.map((img) => getRawUrl(img.path)).join("\n");
          copyText(urls, `${album.images.length} raw links disalin!`);
        });

        actions.appendChild(copyNameBtn);
        actions.appendChild(copyLinksBtn);
        card.appendChild(openBtn);
        card.appendChild(actions);
        gridEl.appendChild(card);
      }

      sectionEl.appendChild(gridEl);
      fragment.appendChild(sectionEl);
    }

    appEl.innerHTML = "";
    if (visibleAlbums === 0) {
      appEl.innerHTML = `<div class="state-box">Tidak ada folder atau file yang cocok dengan "${escapeHtml(query)}".</div>`;
    } else {
      appEl.appendChild(fragment);
    }
  }

  function renderAlbum(section, album, query = "") {
    currentAlbum = { section, album };
    toolbarEl.hidden = false;

    const range = getRangeInfo(album.images);
    albumMetaBadge.textContent = `${album.count} foto · ${range.label}`;

    breadcrumbEl.innerHTML = "";
    const homeBtn = document.createElement("button");
    homeBtn.type = "button";
    homeBtn.textContent = "media";
    homeBtn.addEventListener("click", () => {
      window.location.hash = "";
    });
    breadcrumbEl.appendChild(homeBtn);

    const sep1 = document.createElement("span");
    sep1.textContent = "/";
    breadcrumbEl.appendChild(sep1);

    const secSpan = document.createElement("span");
    secSpan.textContent = section.name;
    breadcrumbEl.appendChild(secSpan);

    if (album.path !== section.path) {
      const sep2 = document.createElement("span");
      sep2.textContent = "/";
      breadcrumbEl.appendChild(sep2);

      const curSpan = document.createElement("span");
      curSpan.className = "current";
      curSpan.textContent = album.name;
      breadcrumbEl.appendChild(curSpan);
    } else {
      secSpan.className = "current";
    }

    const q = query.trim().toLowerCase();
    const images = q
      ? album.images.filter((img) => img.name.toLowerCase().includes(q))
      : album.images;

    appEl.innerHTML = "";
    if (images.length === 0) {
      appEl.innerHTML = `<div class="state-box">Tidak ada foto yang cocok dengan "${escapeHtml(query)}".</div>`;
      return;
    }

    const gridEl = document.createElement("div");
    gridEl.className = "photo-grid";

    images.forEach((img, index) => {
      const rawUrl = getRawUrl(img.path);
      const card = document.createElement("article");
      card.className = "photo-card";

      const thumbBtn = document.createElement("button");
      thumbBtn.type = "button";
      thumbBtn.className = "photo-thumb-btn";
      thumbBtn.innerHTML = `<img src="${getPreviewUrl(img.path)}" alt="${escapeHtml(img.name)}" loading="lazy" decoding="async" />`;
      thumbBtn.addEventListener("click", () => openLightbox(images, index));

      const footer = document.createElement("div");
      footer.className = "photo-footer";

      const meta = document.createElement("div");
      meta.className = "photo-meta";
      meta.innerHTML = `
        <span class="photo-name" title="${escapeHtml(img.name)}">${escapeHtml(img.name)}</span>
        <span class="photo-size">${formatBytes(img.size)}</span>
      `;

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-outline btn-sm";
      copyBtn.textContent = "Copy";
      copyBtn.addEventListener("click", () => {
        copyText(rawUrl, `Copied: ${img.name}`);
      });

      footer.appendChild(meta);
      footer.appendChild(copyBtn);
      card.appendChild(thumbBtn);
      card.appendChild(footer);
      gridEl.appendChild(card);
    });

    appEl.appendChild(gridEl);
  }

  function openLightbox(images, index) {
    lightboxImages = images;
    lightboxIndex = index;
    updateLightbox();
    lightboxEl.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lightboxEl.hidden = true;
    document.body.style.overflow = "";
  }

  function updateLightbox() {
    const img = lightboxImages[lightboxIndex];
    if (!img) return;
    const rawUrl = getRawUrl(img.path);
    lightboxTitle.textContent = `${img.name} (${lightboxIndex + 1}/${lightboxImages.length})`;
    lightboxImg.src = getPreviewUrl(img.path);
    lightboxImg.alt = img.name;
    lightboxUrl.textContent = rawUrl;
    lightboxOpenBtn.href = rawUrl;
    lightboxPrev.hidden = lightboxImages.length <= 1;
    lightboxNext.hidden = lightboxImages.length <= 1;
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function handleRoute() {
    if (!manifest) return;
    const hash = window.location.hash;
    const q = searchInput.value;

    if (hash.startsWith("#album/")) {
      const albumId = decodeURIComponent(hash.slice("#album/".length));
      const found = findAlbumById(albumId);
      if (found) {
        renderAlbum(found.section, found.album, q);
        return;
      }
    }
    renderHome(q);
  }

  // Events
  homeLink.addEventListener("click", (e) => {
    e.preventDefault();
    searchInput.value = "";
    window.location.hash = "";
    renderHome("");
  });

  backBtn.addEventListener("click", () => {
    window.location.hash = "";
  });

  copyFolderBtn.addEventListener("click", () => {
    if (!currentAlbum) return;
    copyText(
      getFolderRawUrl(currentAlbum.album.path),
      `Folder URL disalin: ${currentAlbum.album.name}`
    );
  });

  copyAllBtn.addEventListener("click", () => {
    if (!currentAlbum) return;
    const urls = currentAlbum.album.images.map((img) => getRawUrl(img.path)).join("\n");
    copyText(urls, `${currentAlbum.album.images.length} raw links disalin!`);
  });

  searchInput.addEventListener("input", () => {
    handleRoute();
  });

  lightboxBackdrop.addEventListener("click", closeLightbox);
  lightboxCloseBtn.addEventListener("click", closeLightbox);
  lightboxCopyBtn.addEventListener("click", () => {
    const img = lightboxImages[lightboxIndex];
    if (img) copyText(getRawUrl(img.path), `Copied: ${img.name}`);
  });
  lightboxPrev.addEventListener("click", () => {
    lightboxIndex = (lightboxIndex - 1 + lightboxImages.length) % lightboxImages.length;
    updateLightbox();
  });
  lightboxNext.addEventListener("click", () => {
    lightboxIndex = (lightboxIndex + 1) % lightboxImages.length;
    updateLightbox();
  });

  document.addEventListener("keydown", (e) => {
    if (lightboxEl.hidden) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") lightboxPrev.click();
    if (e.key === "ArrowRight") lightboxNext.click();
  });

  window.addEventListener("hashchange", handleRoute);

  async function init() {
    try {
      const res = await fetch("./manifest.json", { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      manifest = await res.json();
      statsBadge.textContent = `${manifest.totalAlbums} folder · ${manifest.totalImages} foto`;
      handleRoute();
    } catch (err) {
      statsBadge.textContent = "Error";
      appEl.innerHTML = `<div class="state-box">Gagal memuat <code>manifest.json</code> (${escapeHtml(err.message)}).</div>`;
    }
  }

  init();
})();

