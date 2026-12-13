// Merges the per-area Arabic dictionaries. Each area file is owned by one workstream to avoid edit conflicts.
import common from './common';
import authLanding from './auth-landing';
import profileSetup from './profile-setup';
import homePages from './home-pages';
import assessmentReports from './assessment-reports';
import emergencyPublic from './emergency-public';

const parts = { common, authLanding, profileSetup, homePages, assessmentReports, emergencyPublic };
const merged = {};
for (const [area, dict] of Object.entries(parts)) {
  for (const [key, value] of Object.entries(dict)) {
    if (import.meta.env.DEV && key in merged && merged[key] !== value) console.warn(`[i18n] conflicting Arabic for "${key}" in ${area}`);
    merged[key] = value;
  }
}
export default merged;
