import { startWorkspace } from '../../../../../shared/workspaceStartup.js';

// The built workspace embeds these same settings and the hashed poster URLs.
startWorkspace({
  url: import.meta.env.VITE_SUPABASE_URL,
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
  posters: {
    'light-still': new URL('./media/tour-light-still.webp', import.meta.url).href,
    'dark-still': new URL('./media/tour-dark-still.webp', import.meta.url).href,
    'light-small-still': new URL('./media/tour-light-small-still.webp', import.meta.url).href,
    'dark-small-still': new URL('./media/tour-dark-small-still.webp', import.meta.url).href,
    light: new URL('./media/tour-light.webp', import.meta.url).href,
    dark: new URL('./media/tour-dark.webp', import.meta.url).href,
    'light-small': new URL('./media/tour-light-small.webp', import.meta.url).href,
    'dark-small': new URL('./media/tour-dark-small.webp', import.meta.url).href,
  },
});
