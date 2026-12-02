const fs = require('fs');
const path = require('path');

const UPLOADS_ROOT = path.resolve(process.cwd(), 'public', 'uploads');

/**
 * Resolves a `/uploads/...` public URL to an absolute path inside `public/uploads/`.
 * Returns `null` for external URLs, static `/assets/` or `/icons/`, or traversal attempts.
 */
function resolveLocalUploadPath(publicUrl) {
  if (!publicUrl || typeof publicUrl !== 'string') return null;
  const clean = publicUrl.split('?')[0].split('#')[0].trim();
  if (!clean.startsWith('/uploads/')) return null;

  const rel = clean.slice('/uploads/'.length);
  const abs = path.resolve(UPLOADS_ROOT, rel);
  if (!abs.startsWith(UPLOADS_ROOT + path.sep) && abs !== UPLOADS_ROOT) {
    return null;
  }
  return abs;
}

/**
 * Safely deletes a local file under `public/uploads/`.
 */
async function deleteLocalMediaFile(publicUrl) {
  const abs = resolveLocalUploadPath(publicUrl);
  if (!abs) return false;
  try {
    if (fs.existsSync(abs)) {
      await fs.promises.unlink(abs);
      return true;
    }
  } catch (err) {
    console.warn(`[MediaStorage] Failed to delete ${abs}:`, err.message);
  }
  return false;
}

/**
 * Safely moves/renames a file across directories, falling back to copy+unlink on EXDEV.
 */
async function safeMoveFile(srcAbs, destAbs) {
  if (srcAbs === destAbs) return;
  const destDir = path.dirname(destAbs);
  if (!fs.existsSync(destDir)) {
    await fs.promises.mkdir(destDir, { recursive: true });
  }
  if (fs.existsSync(destAbs)) {
    await fs.promises.unlink(destAbs).catch(() => {});
  }
  try {
    await fs.promises.rename(srcAbs, destAbs);
  } catch (err) {
    if (err.code === 'EXDEV') {
      await fs.promises.copyFile(srcAbs, destAbs);
      await fs.promises.unlink(srcAbs).catch(() => {});
    } else {
      throw err;
    }
  }
}

/**
 * Renames a single uploaded `/uploads/...` asset to `<targetDirRel>/<targetBaseName><ext>`,
 * deleting `oldUrl` if it was replaced.
 */
async function syncSingleEntityMedia(oldUrl, newUrl, targetDirRel, targetBaseName) {
  const cleanNew = typeof newUrl === 'string' ? newUrl.trim() : newUrl;
  const cleanOld = typeof oldUrl === 'string' ? oldUrl.trim() : oldUrl;

  if (!cleanNew) {
    if (cleanOld && cleanOld.startsWith('/uploads/')) {
      await deleteLocalMediaFile(cleanOld);
    }
    return cleanNew;
  }

  const srcAbs = resolveLocalUploadPath(cleanNew);
  if (!srcAbs || !fs.existsSync(srcAbs)) {
    if (cleanOld && cleanOld !== cleanNew && cleanOld.startsWith('/uploads/')) {
      await deleteLocalMediaFile(cleanOld);
    }
    return cleanNew;
  }

  const ext = path.extname(srcAbs) || '.webp';
  const safeBase = String(targetBaseName).replace(/[^a-zA-Z0-9_-]/g, '_');
  const destRel = path.posix.join(targetDirRel, `${safeBase}${ext}`);
  const destAbs = path.resolve(UPLOADS_ROOT, targetDirRel, `${safeBase}${ext}`);
  const destUrl = `/uploads/${destRel}`;

  if (cleanOld && cleanOld !== cleanNew && cleanOld !== destUrl && cleanOld.startsWith('/uploads/')) {
    await deleteLocalMediaFile(cleanOld);
  }

  if (srcAbs !== destAbs) {
    await safeMoveFile(srcAbs, destAbs);
  }

  return destUrl;
}

/**
 * Synchronizes product images:
 * - Cover (index 0 / is_primary) -> `/uploads/products/prod-cover-<ID><ext>`
 * - Other images (index >= 1)    -> `/uploads/products/prod-<number>-<ID><ext>`
 * - Deletes any old `/uploads/...` images that were removed or replaced.
 * Collision-safe two-pass rename so reordering `prod-2` -> `prod-cover` never loses files.
 */
async function syncProductImagesMedia(productId, oldUrls = [], newImageEntries = []) {
  const safeId = String(productId).replace(/[^a-zA-Z0-9_-]/g, '_');
  const normalizedList = Array.isArray(newImageEntries) ? newImageEntries : [];

  // Map each new entry to its source path & canonical target path
  const plan = [];
  let galleryCounter = 0;

  for (let i = 0; i < normalizedList.length; i++) {
    const entry = normalizedList[i];
    const rawUrl = typeof entry === 'string' ? entry : entry?.image_url;
    if (!rawUrl || typeof rawUrl !== 'string') continue;

    const srcAbs = resolveLocalUploadPath(rawUrl);
    const isCover = i === 0;
    const baseName = isCover
      ? `prod-cover-${safeId}`
      : `prod-${++galleryCounter}-${safeId}`;

    if (srcAbs && fs.existsSync(srcAbs)) {
      const ext = path.extname(srcAbs) || '.webp';
      const destAbs = path.resolve(UPLOADS_ROOT, 'products', `${baseName}${ext}`);
      const destUrl = `/uploads/products/${baseName}${ext}`;
      plan.push({ entry, rawUrl, srcAbs, destAbs, destUrl });
    } else {
      plan.push({ entry, rawUrl, srcAbs: null, destAbs: null, destUrl: rawUrl });
    }
  }

  // Delete any old local files that are neither kept as source nor overwritten as dest
  const activeSrcSet = new Set(plan.map((p) => p.srcAbs).filter(Boolean));
  const activeDestSet = new Set(plan.map((p) => p.destAbs).filter(Boolean));

  for (const oldUrl of oldUrls) {
    const oldAbs = resolveLocalUploadPath(oldUrl);
    if (oldAbs && !activeSrcSet.has(oldAbs) && !activeDestSet.has(oldAbs)) {
      await deleteLocalMediaFile(oldUrl);
    }
  }

  // Pass 1: Move any local sources that need renaming into unique temp paths to avoid collisions
  const tempMoves = [];
  for (let i = 0; i < plan.length; i++) {
    const p = plan[i];
    if (p.srcAbs && p.destAbs && p.srcAbs !== p.destAbs) {
      const tmpAbs = `${p.srcAbs}.tmp_${Date.now()}_${i}`;
      await safeMoveFile(p.srcAbs, tmpAbs);
      tempMoves.push({ ...p, tmpAbs });
    }
  }

  // Pass 2: Move temp files into final canonical `prod-cover-ID` / `prod-[number]-ID` names
  for (const m of tempMoves) {
    await safeMoveFile(m.tmpAbs, m.destAbs);
  }

  return plan.map((p) => p.destUrl);
}

module.exports = {
  resolveLocalUploadPath,
  deleteLocalMediaFile,
  syncSingleEntityMedia,
  syncProductImagesMedia,
};
