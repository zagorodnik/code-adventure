import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, session } from '../api';
import Logo from '../components/Logo';

export default function Login() {
  const nav = useNavigate();
  const [tab, setTab] = useState<'student' | 'teacher'>('student');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [f, setF] = useState({ code: '', name: '', pin: '', email: '', password: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (tab === 'student') {
        const r = await api('/student/login', { body: { code: f.code, name: f.name, pin: f.pin } });
        session.set({ token: r.token, role: 'student', name: r.name, className: r.className, grade: r.grade });
        nav('/levels');
      } else {
        const r = await api(`/teacher/${mode}`, { body: { name: f.name, email: f.email, password: f.password } });
        session.set({ token: r.token, role: 'teacher', name: r.name });
        nav('/teacher');
      }
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <Logo size={44} />
        <p className="login-lead">Склади програму — і робот пройде лабіринт.</p>
        <div className="tabs">
          <button className={tab === 'student' ? 'on' : ''} onClick={() => setTab('student')}>Я учень</button>
          <button className={tab === 'teacher' ? 'on' : ''} onClick={() => setTab('teacher')}>Я вчитель</button>
        </div>
        <form onSubmit={submit} className="form">
          {tab === 'student' ? <>
            <label>Код класу<input value={f.code} onChange={set('code')} placeholder="напр. K7MX2Q" autoCapitalize="characters" required /></label>
            <label>Ім’я та прізвище<input value={f.name} onChange={set('name')} required /></label>
            <label>PIN (4 цифри)<input value={f.pin} onChange={set('pin')} inputMode="numeric" maxLength={4} pattern="\d{4}" required /></label>
            <p className="hint">Вперше тут? Придумай PIN і запам’ятай його — він знадобиться наступного разу.</p>
          </> : <>
            {mode === 'register' && <label>Ім’я<input value={f.name} onChange={set('name')} required /></label>}
            <label>E-mail<input type="email" value={f.email} onChange={set('email')} required /></label>
            <label>Пароль<input type="password" value={f.password} onChange={set('password')} minLength={6} required /></label>
          </>}
          {err && <div className="error">{err}</div>}
          <button className="btn primary big" disabled={busy}>{tab === 'teacher' && mode === 'register' ? 'Зареєструватися' : 'Увійти'}</button>
          {tab === 'teacher' && <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
            {mode === 'login' ? 'Немає акаунта? Зареєструватися' : 'Вже є акаунт? Увійти'}</button>}
        </form>
        <p className="login-foot"><Link to="/about">Про проєкт</Link></p>
      </div>
    </div>
  );
}
