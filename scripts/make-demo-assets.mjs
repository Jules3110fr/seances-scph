// Génère les fichiers de démonstration (public/demo). Nécessite : npm i --no-save pdf-lib sharp
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

const violet = rgb(0x5b / 255, 0x2c / 255, 0x83 / 255);
const jaune = rgb(1, 0xc8 / 255, 0x3d / 255);
const texte = rgb(0.12, 0.11, 0.14);

async function seancePdf(file, titre, blocs) {
  const pdf = await PDFDocument.create();
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  blocs.forEach((page, i) => {
    const p = pdf.addPage([595, 842]);
    p.drawRectangle({ x: 0, y: 762, width: 595, height: 80, color: violet });
    p.drawRectangle({ x: 0, y: 756, width: 595, height: 6, color: jaune });
    p.drawText('SCPH - ' + titre, { x: 36, y: 795, size: 22, font: bold, color: rgb(1, 1, 1) });
    p.drawText(`Page ${i + 1} / ${blocs.length} - document de démonstration`, { x: 36, y: 774, size: 10, font, color: rgb(1, 1, 1) });
    let y = 720;
    for (const [h, lignes] of page) {
      p.drawText(h, { x: 36, y, size: 16, font: bold, color: violet });
      y -= 24;
      for (const l of lignes) { p.drawText('- ' + l, { x: 48, y, size: 12, font, color: texte }); y -= 20; }
      y -= 18;
    }
  });
  writeFileSync(`public/demo/${file}`, await pdf.save());
}

await seancePdf('seance-demo-1.pdf', 'Séance U13 - Jeu rapide', [
  [
    ['Échauffement (15 min)', ['Jeu des déménageurs avec ballon', 'Passes en triangle, course et appel', 'Gammes athlétiques et gainage']],
    ['Situation 1 : montée de balle (20 min)', ['2 contre 1 puis 3 contre 2', 'Consigne : jouer vite vers l’avant', 'Variable : le gardien relance en 3 secondes']],
  ],
  [
    ['Situation 2 : jeu collectif (25 min)', ['4 contre 4 sur demi-terrain', 'Points bonus pour une passe avant la zone', 'Rotation toutes les 4 minutes']],
    ['Retour au calme (10 min)', ['Tirs libres, étirements', 'Bilan : ce qui a bien marché']],
  ],
]);
await seancePdf('seance-demo-2.pdf', 'Séance U11 - Découverte', [
  [
    ['Échauffement ludique (15 min)', ['Béret avec ballon', 'Relais de dribbles', 'Passes à deux en déplacement']],
    ['Atelier tirs (20 min)', ['3 ateliers : tir en appui, en suspension, contre-attaque', 'Rotation toutes les 6 minutes']],
    ['Match à thème (20 min)', ['Match 5 contre 5, un but = 1 point, 3 passes = 1 point']],
  ],
]);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1700" viewBox="0 0 1200 1700">
<rect width="1200" height="1700" fill="#fff"/>
<rect width="1200" height="170" fill="#5B2C83"/><rect y="170" width="1200" height="14" fill="#FFC83D"/>
<text x="60" y="105" font-family="Arial, sans-serif" font-weight="700" font-size="64" fill="#fff">Séance U15 - Défense 6-0</text>
<text x="60" y="260" font-family="Arial, sans-serif" font-size="36" fill="#3F1D5C" font-weight="700">Schéma (image de démonstration)</text>
<rect x="100" y="320" width="1000" height="900" rx="12" fill="#F3ECFA" stroke="#5B2C83" stroke-width="6"/>
<path d="M100 770 H1100" stroke="#5B2C83" stroke-width="3" stroke-dasharray="14 10"/>
<path d="M300 320 A300 300 0 0 0 900 320" fill="none" stroke="#5B2C83" stroke-width="6"/>
${[250, 400, 550, 650, 800, 950].map((x) => `<circle cx="${x}" cy="470" r="30" fill="#5B2C83"/>`).join('')}
${[330, 500, 700, 870].map((x) => `<circle cx="${x}" cy="760" r="30" fill="#FFC83D" stroke="#3F1D5C" stroke-width="4"/>`).join('')}
<g font-family="Arial, sans-serif" font-size="38" fill="#1E1B24">
<text x="100" y="1340">1. Les défenseurs (violet) restent alignés, bras actifs.</text>
<text x="100" y="1410">2. Les attaquants (jaune) circulent et cherchent l’espace.</text>
<text x="100" y="1480">3. Changement de rôle toutes les 5 minutes.</text></g></svg>`;
await sharp(Buffer.from(svg)).png().toFile('public/demo/seance-demo-image.png');
console.log('ok');
