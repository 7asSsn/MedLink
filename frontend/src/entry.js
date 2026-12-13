import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import './typography.css';
import './i18n';
import { currentPath } from './paths';

if (currentPath === '/') {
  import('./landing.jsx');
} else if (currentPath === '/e') {
  // Public responder page: lazily loaded, never pulls in the authenticated app bundle.
  import('./medical-id.jsx');
} else {
  import('./main.jsx');
}
