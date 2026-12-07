const base = import.meta.env.BASE_URL;

export const appPath = path => base + path.slice(1);
export const currentPath = ('/' + location.pathname.slice(base.length)).replace(/\/$/, '') || '/';
