// Régénère les icônes PWA depuis public/logo.svg (nécessite : npm i --no-save sharp).
// Usage : node scripts/make-icons.mjs
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const svg = readFileSync('public/logo.svg');
const violet = '#5B2C83';

async function plain(size, name) {
  await sharp(svg, { density: 384 }).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(`public/${name}`);
}
async function onBackground(size, inner, name) {
  const logo = await sharp(svg, { density: 384 }).resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: violet } })
    .composite([{ input: logo, gravity: 'centre' }]).png().toFile(`public/${name}`);
}
await onBackground(192, 150, 'pwa-192.png');
await onBackground(512, 400, 'pwa-512.png');
await onBackground(512, 300, 'pwa-maskable-512.png'); // zone de sécurité maskable
await onBackground(180, 140, 'apple-touch-icon.png');
console.log('Icônes générées.');
