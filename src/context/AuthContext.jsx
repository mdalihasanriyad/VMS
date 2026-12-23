import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api.js';
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking
  useEffect(() => { api.get('/auth/me').then((r) => setUser(r.data.user)).catch(() => setUser(null)); }, []);
  const login = async (body) => setUser((await api.post('/auth/login', body)).data.user);
  const logout = async () => { await api.post('/auth/logout').catch((e) => { if (e.response?.status !== 401) throw e; }); setUser(null); };
  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>;
}
