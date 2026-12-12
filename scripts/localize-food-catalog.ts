import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { localizeFoodName } from '../src/lib/foods/spanish-food-names';

const gzipPath = 'public/data/food-catalog.db.gz';
const manifestPath = 'public/data/catalog-manifest.json';
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-es-'));
const dbPath = path.join(tempDir, 'catalog.db');
fs.writeFileSync(dbPath, gunzipSync(fs.readFileSync(gzipPath)));
const db = new DatabaseSync(dbPath);
let changed = 0;
try {
  db.exec('BEGIN');
  const rows = db.prepare("SELECT rowid, name, brand, aliases, category FROM foods WHERE brand IS NULL OR trim(brand)=''").all();
  const removeIndex = db.prepare("INSERT INTO foods_fts(foods_fts,rowid,name,brand,aliases,category) VALUES ('delete',?,?,?,?,?)");
  const addIndex = db.prepare('INSERT INTO foods_fts(rowid,name,brand,aliases,category) VALUES (?,?,?,?,?)');
  const update = db.prepare('UPDATE foods SET name=?, aliases=? WHERE rowid=?');
  for (const row of rows) {
    const original = { name: String(row.name), aliases: String(row.aliases ?? '').split('|').filter(Boolean) };
    const translated = localizeFoodName(original);
    if (translated === original) continue;
    removeIndex.run(row.rowid, row.name, row.brand, row.aliases, row.category);
    const aliases = translated.aliases.join('|');
    update.run(translated.name, aliases, row.rowid);
    addIndex.run(row.rowid, translated.name, row.brand, aliases, row.category);
    changed++;
  }
  if (changed) {
    const revision = Number(manifest.version.match(/-es[.](\d+)$/)?.[1] ?? 0) + 1;
    manifest.version = manifest.version.replace(/-es[.]\d+$/, '') + '-es.' + revision;
    manifest.builtAt = new Date().toISOString();
    const meta = db.prepare('UPDATE catalog_meta SET value=? WHERE key=?');
    meta.run(manifest.version, 'version');
    meta.run(manifest.builtAt, 'built_at');
  }
  db.exec('COMMIT');
  db.exec("INSERT INTO foods_fts(foods_fts,rank) VALUES('integrity-check',1)");
  const check = db.prepare('PRAGMA quick_check').get();
  if (!check || Object.values(check)[0] !== 'ok') throw new Error('Catalog integrity check failed');
} finally {
  db.close();
}
if (changed) {
  const raw = fs.readFileSync(dbPath);
  const gzip = gzipSync(raw, { level: 9 });
  Object.assign(manifest, { sha256: createHash('sha256').update(raw).digest('hex'), rawBytes: raw.length, gzipBytes: gzip.length });
  fs.writeFileSync(gzipPath, gzip);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
}
fs.unlinkSync(dbPath);
fs.rmdirSync(tempDir);
console.log(`Translated ${changed} food records; nutrition, IDs, and provenance preserved.`);
