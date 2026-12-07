export type Role = 'student' | 'teacher';
const KEY = 'aq_session';
export interface Session { token: string; role: Role; name: string; className?: string; grade?: number }
export const session = {
  get(): Session | null { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } },
  set(s: Session) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } },
  clear() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } },
};
export async function api<T = any>(path: string, opts: { method?: string; body?: any } = {}): Promise<T> {
  const s = session.get();
  const res = await fetch('/api' + path, {
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(s ? { Authorization: 'Bearer ' + s.token } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) { session.clear(); location.href = '/'; }
  if (!res.ok) throw new Error(data.error || 'Помилка з’єднання');
  return data;
}
export const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};
