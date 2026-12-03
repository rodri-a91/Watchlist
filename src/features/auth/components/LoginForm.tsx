import { useState, type FormEvent } from 'react';
import { useAuth } from '../hooks/useAuth';

export function LoginForm() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(false);
    setSubmitting(true);
    const ok = await signIn(email.trim(), password);
    setSubmitting(false);
    if (ok) setPassword('');
    else setError(true);
  }

  return (
    <section className="login-section">
      <div className="login-card">
        <p className="login-subtitle">Inicia sesión para acceder a tu lista</p>
        <form className="login-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="login-email">Email</label>
            <input id="login-email" type="email" required autoComplete="email" placeholder="tu@email.com"
                   value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="login-password">Contraseña</label>
            <input id="login-password" type="password" required autoComplete="current-password"
                   value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          {error && <p className="login-error">Email o contraseña incorrectos.</p>}
          <button type="submit" className="btn-primary login-submit" disabled={submitting}>
            {submitting ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </div>
    </section>
  );
}
