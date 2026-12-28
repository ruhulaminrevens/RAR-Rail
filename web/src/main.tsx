import '@fontsource-variable/anek-bangla/wght.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import './scene.css';
import './book.css';
import './looks.css';
import { watchForUpdates } from './lib/app-update';
import { applySavedTimetable } from './lib/timetable';

watchForUpdates();
applySavedTimetable();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
