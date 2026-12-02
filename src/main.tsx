import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import './styles.css';

render(<App />, document.getElementById('app')!);

// Service worker : mise en cache de l'application et des fichiers déjà consultés (usage hors-ligne).
registerSW({ immediate: true });
