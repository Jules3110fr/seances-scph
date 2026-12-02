import { toast } from './toast';

/** Web Share API, avec repli : copie du lien dans le presse-papiers. */
export async function shareLink(title: string, url: string) {
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (nav.share) {
    try {
      await nav.share({ title, text: title, url });
      return;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Lien copié dans le presse-papiers');
  } catch {
    window.prompt('Copie ce lien :', url);
  }
}
