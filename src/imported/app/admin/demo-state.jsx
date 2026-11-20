import { createContext, useContext, useReducer, useState } from 'react';
import { createDemoAdmin, demoAdminReducer } from '@/imported/lib/demo-admin';
const Context = createContext(null);
export function DemoAdminProvider({ theme, children }) {
  const [state, dispatch] = useReducer(demoAdminReducer, theme, createDemoAdmin);
  const [message, setMessage] = useState('');
  const change = action => { dispatch(action); setMessage('Alteração simulada. Nenhum dado real foi afetado.'); };
  return <Context.Provider value={{ state, change, message }}>{children}</Context.Provider>;
}
export const useDemoAdmin = () => useContext(Context);