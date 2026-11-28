import { createContext, useContext } from 'react';
// Which management API the agenda widgets talk to: the salon (/api/admin) or an independent professional (/api/pro).
export const ApiBase = createContext('/api/admin');
export const useApiBase = () => useContext(ApiBase);
