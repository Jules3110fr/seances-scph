// Génère les logos web et les icônes d'installation depuis assets/logo-scph.png
// (nécessite : npm i --no-save sharp). Usage : node scripts/make-icons.mjs
import sharp from 'sharp';

const SRC = 'assets/logo-scph.png';
const VIOLET = '#66306E';
const clear = { r: 0, g: 0, b: 0, alpha: 0 };

async function logo(size, name) {
  await sharp(SRC).resize(size, size, { fit: 'contain', background: clear }).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(`public/${name}`);
}
async function onBackground(size, inner, name) {
  const l = await sharp(SRC).resize(inner, inner, { fit: 'contain', background: clear }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: VIOLET } })
    .composite([{ input: l, gravity: 'centre' }]).png({ compressionLevel: 9 }).toFile(`public/${name}`);
}

await logo(64, 'favicon.png');
await logo(192, 'logo-192.png'); // en-tête
await logo(640, 'logo-640.png'); // animation d'ouverture
await onBackground(192, 172, 'pwa-192.png');
await onBackground(512, 460, 'pwa-512.png');
await onBackground(512, 360, 'pwa-maskable-512.png'); // zone de sécurité maskable
await onBackground(180, 160, 'apple-touch-icon.png');
console.log('Logos et icônes générés.');
