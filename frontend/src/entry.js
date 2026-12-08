import '@fontsource-variable/cairo';
import './typography.css';
import { currentPath } from './paths';

if (currentPath === '/') {
  import('./landing.jsx');
} else {
  import('./main.jsx');
}
