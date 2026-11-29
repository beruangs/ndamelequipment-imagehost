import fs from "node:fs";
import path from "node:path";

const REPO = "beruangs/ndamelequipment-imagehost";
const BRANCH = "master";
const MEDIA_DIR = path.resolve("media");
const OUTPUT_FILE = path.resolve("manifest.json");

const IMAGE_EXTS = new Set([
  ".webp",
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".avif",
  ".svg",
]);

const naturalCompare = (a, b) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

function isImageFile(filename) {
  if (filename.startsWith(".")) return false;
  return IMAGE_EXTS.has(path.extname(filename).toLowerCase());
}

function collectImagesRecursive(dirPath, relBase) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const images = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(dirPath, entry.name);
    const relPath = path.posix.join(relBase, entry.name);

    if (entry.isDirectory()) {
      images.push(...collectImagesRecursive(fullPath, relPath));
    } else if (entry.isFile() && isImageFile(entry.name)) {
      const stat = fs.statSync(fullPath);
      images.push({
        name: entry.name,
        path: relPath,
        size: stat.size,
      });
    }
  }

  return images.sort((a, b) => naturalCompare(a.path, b.path));
}

function buildManifest() {
  if (!fs.existsSync(MEDIA_DIR)) {
    throw new Error(`Folder tidak ditemukan: ${MEDIA_DIR}`);
  }

  const topEntries = fs
    .readdirSync(MEDIA_DIR, { withFileTypes: true })
    .filter((e) => !e.name.startsWith("."))
    .sort((a, b) => naturalCompare(a.name, b.name));

  const sections = [];
  const rootImages = [];

  for (const entry of topEntries) {
    const fullPath = path.join(MEDIA_DIR, entry.name);
    const relPath = path.posix.join("media", entry.name);

    if (entry.isFile() && isImageFile(entry.name)) {
      const stat = fs.statSync(fullPath);
      rootImages.push({ name: entry.name, path: relPath, size: stat.size });
      continue;
    }

    if (!entry.isDirectory()) continue;

    const childEntries = fs
      .readdirSync(fullPath, { withFileTypes: true })
      .filter((e) => !e.name.startsWith("."))
      .sort((a, b) => naturalCompare(a.name, b.name));

    const albums = [];
    const directImages = [];

    for (const child of childEntries) {
      const childFull = path.join(fullPath, child.name);
      const childRel = path.posix.join(relPath, child.name);

      if (child.isDirectory()) {
        const images = collectImagesRecursive(childFull, childRel);
        if (images.length > 0) {
          const coverImg =
            images.find((img) => /^cover\./i.test(img.name)) || images[0];
          albums.push({
            id: childRel,
            name: child.name,
            path: childRel,
            cover: coverImg.path,
            count: images.length,
            images,
          });
        }
      } else if (child.isFile() && isImageFile(child.name)) {
        const stat = fs.statSync(childFull);
        directImages.push({
          name: child.name,
          path: childRel,
          size: stat.size,
        });
      }
    }

    if (directImages.length > 0) {
      directImages.sort((a, b) => naturalCompare(a.name, b.name));
      albums.unshift({
        id: relPath,
        name: entry.name,
        path: relPath,
        cover: directImages[0].path,
        count: directImages.length,
        images: directImages,
      });
    }

    if (albums.length > 0) {
      sections.push({
        name: entry.name,
        path: relPath,
        albumCount: albums.length,
        imageCount: albums.reduce((sum, a) => sum + a.count, 0),
        albums,
      });
    }
  }

  if (rootImages.length > 0) {
    rootImages.sort((a, b) => naturalCompare(a.name, b.name));
    sections.unshift({
      name: "media",
      path: "media",
      albumCount: 1,
      imageCount: rootImages.length,
      albums: [
        {
          id: "media",
          name: "Root Media",
          path: "media",
          cover: rootImages[0].path,
          count: rootImages.length,
          images: rootImages,
        },
      ],
    });
  }

  const totalImages = sections.reduce((sum, s) => sum + s.imageCount, 0);
  const totalAlbums = sections.reduce((sum, s) => sum + s.albumCount, 0);

  const manifest = {
    repo: REPO,
    branch: BRANCH,
    generatedAt: new Date().toISOString(),
    totalAlbums,
    totalImages,
    sections,
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `manifest.json updated: ${sections.length} section(s), ${totalAlbums} album(s), ${totalImages} image(s).`
  );
}

buildManifest();

