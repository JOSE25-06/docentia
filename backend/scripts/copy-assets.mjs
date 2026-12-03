import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..');

const SRC_KNOWLEDGE_DIR = path.join(backendRoot, 'src', 'knowledge');
const DIST_KNOWLEDGE_DIR = path.join(backendRoot, 'dist', 'knowledge');
const ALLOWED_EXTENSIONS = new Set(['.json', '.md', '.png', '.jpg', '.jpeg', '.webp']);

async function copyRecursive(srcDir, destDir) {
  let copiedCount = 0;
  let entries = [];
  try {
    entries = await fs.readdir(srcDir, { withFileTypes: true });
  } catch (err) {
    if (err && err.code === 'ENOENT') return 0;
    throw err;
  }

  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      copiedCount += await copyRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (ALLOWED_EXTENSIONS.has(ext)) {
        await fs.mkdir(destDir, { recursive: true });
        await fs.copyFile(srcPath, destPath);
        copiedCount += 1;
      }
    }
  }
  return copiedCount;
}

async function main() {
  const count = await copyRecursive(SRC_KNOWLEDGE_DIR, DIST_KNOWLEDGE_DIR);
  console.log(`[Build Assets] ${count} archivo(s) de conocimiento copiados a ${DIST_KNOWLEDGE_DIR}`);
}

main().catch((err) => {
  console.error('[Build Assets] Error copiando recursos:', err);
  process.exit(1);
});

