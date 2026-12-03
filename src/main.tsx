import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import './styles.css';

declare global {
  interface Window {
    __scphReady?: () => void;
  }
}

render(<App />, document.getElementById('app')!);
window.__scphReady?.(); // termine l'animation d'ouverture (voir index.html)

// Service worker : mise en cache de l'application et des fichiers déjà consultés (usage hors-ligne).
registerSW({ immediate: true });
