import { useRouter as useTanStackRouter } from '@tanstack/react-router';
export function useRouter(){ const router=useTanStackRouter(); return {refresh:()=>router.invalidate(),push:path=>window.location.assign(path),replace:path=>window.location.replace(path)}; }
export function usePathname(){return useTanStackRouter().state.location.pathname;}
