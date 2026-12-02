
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const out = path.join(root, 'www');

const files = [
  'index.html',
  'app.js',
  'offline-store.js',
  'style.css',
  'manifest.json',
  'sw.js',
  'icons'
];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

for (const name of files) {
  const source = path.join(root, name);

  if (!fs.existsSync(source)) {
    throw new Error(`Missing required file: ${name}`);
  }

  fs.cpSync(source, path.join(out, name), {
    recursive: true
  });
}

const vendor = path.join(out, 'vendor');
fs.mkdirSync(vendor, { recursive: true });

const libraries = [
  ['chart.js/dist/chart.umd.min.js', 'chart.umd.min.js'],
  ['jspdf/dist/jspdf.umd.min.js', 'jspdf.umd.min.js'],
  ['jspdf-autotable/dist/jspdf.plugin.autotable.js', 'jspdf.plugin.autotable.min.js'],
  ['xlsx/dist/xlsx.full.min.js', 'xlsx.full.min.js']
];

for (const [source, destination] of libraries) {
  const from = path.join(root, 'node_modules', source);

  if (!fs.existsSync(from)) {
    throw new Error(`Missing offline library: ${source}`);
  }

  fs.copyFileSync(from, path.join(vendor, destination));
}

console.log('PVGR offline web app built successfully.');
