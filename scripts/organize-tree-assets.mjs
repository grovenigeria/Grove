import fs from "fs";
import path from "path";
import sharp from "sharp";

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, "public");
const SOURCE_DIR = path.join(ROOT, "assets-source");
const OUT_TREE_DIR = path.join(PUBLIC_DIR, "tree");
const OUT_BOXES_DIR = path.join(OUT_TREE_DIR, "boxes");
const OUT_ORNS_DIR = path.join(OUT_TREE_DIR, "ornaments");

for (const dir of [SOURCE_DIR, OUT_TREE_DIR, OUT_BOXES_DIR, OUT_ORNS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const files = fs.readdirSync(PUBLIC_DIR);

function findAsset(patterns) {
  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (![".png", ".jpg", ".jpeg", ".webp"].includes(ext)) continue;
    const base = path.basename(file, ext).toLowerCase();
    if (patterns.some((p) => p === base)) {
      return file;
    }
  }
  return null;
}

const report = {
  stages: [],
  boxes: [],
  ornaments: [],
  missingOrRenamed: [],
};

async function processAsset({ srcFile, outPath, width, height, fit, maxBytes, quality }) {
  const srcPath = path.join(PUBLIC_DIR, srcFile);
  const backupPath = path.join(SOURCE_DIR, srcFile);

  let q = quality;
  let buf = await sharp(srcPath)
    .resize(width, height, { fit, withoutEnlargement: true })
    .webp({ quality: q, alphaQuality: 90 })
    .toBuffer();

  while (buf.length > maxBytes && q > 40) {
    q -= 8;
    buf = await sharp(srcPath)
      .resize(width, height, { fit, withoutEnlargement: true })
      .webp({ quality: q, alphaQuality: 85 })
      .toBuffer();
  }

  fs.writeFileSync(outPath, buf);
  fs.renameSync(srcPath, backupPath);
  return { sizeKb: (buf.length / 1024).toFixed(1), quality: q };
}

async function main() {
  // 8 stages
  for (let i = 1; i <= 8; i++) {
    const match = findAsset([`stage-${i}`, `stage${i}`]);
    if (!match) {
      report.missingOrRenamed.push(`stage-${i} (missing)`);
      continue;
    }
    if (path.basename(match, path.extname(match)).toLowerCase() !== `stage-${i}`) {
      report.missingOrRenamed.push(`${match} -> normalized to tree/stage-${i}.webp`);
    }
    const res = await processAsset({
      srcFile: match,
      outPath: path.join(OUT_TREE_DIR, `stage-${i}.webp`),
      width: 1200,
      height: 1500,
      fit: "cover",
      maxBytes: 200 * 1024,
      quality: 84,
    });
    report.stages.push({ file: `public/tree/stage-${i}.webp`, ...res });
  }

  // 6 boxes
  for (let i = 1; i <= 6; i++) {
    const match = findAsset([`box-${i}`, `box${i}`]);
    if (!match) {
      report.missingOrRenamed.push(`box-${i} (missing)`);
      continue;
    }
    if (path.basename(match, path.extname(match)).toLowerCase() !== `box-${i}`) {
      report.missingOrRenamed.push(`${match} -> normalized to tree/boxes/box-${i}.webp`);
    }
    const res = await processAsset({
      srcFile: match,
      outPath: path.join(OUT_BOXES_DIR, `box-${i}.webp`),
      width: 320,
      height: 320,
      fit: "inside",
      maxBytes: 40 * 1024,
      quality: 86,
    });
    report.boxes.push({ file: `public/tree/boxes/box-${i}.webp`, ...res });
  }

  // 5 ornaments (handles orn-N, ornN, and orbN)
  for (let i = 1; i <= 5; i++) {
    const match = findAsset([`orn-${i}`, `orn${i}`, `orb${i}`]);
    if (!match) {
      report.missingOrRenamed.push(`orn-${i} (missing)`);
      continue;
    }
    if (path.basename(match, path.extname(match)).toLowerCase() !== `orn-${i}`) {
      report.missingOrRenamed.push(`${match} -> normalized to tree/ornaments/orn-${i}.webp`);
    }
    const res = await processAsset({
      srcFile: match,
      outPath: path.join(OUT_ORNS_DIR, `orn-${i}.webp`),
      width: 220,
      height: 220,
      fit: "inside",
      maxBytes: 40 * 1024,
      quality: 86,
    });
    report.ornaments.push({ file: `public/tree/ornaments/orn-${i}.webp`, ...res });
  }

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
