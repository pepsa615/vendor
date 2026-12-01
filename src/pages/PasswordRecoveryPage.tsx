import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client.ts';
import { AuthShell } from '../components/shared/AuthShell.tsx';
import { Alert, Button, FormField, Input, PasswordInput } from '../components/ui/index.ts';

export default function PasswordRecoveryPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [requested, setRequested] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return <AuthShell><h1 className="text-3xl font-bold">Reset your password</h1><p className="mt-2 text-muted">We will email a six-digit code if the account exists.</p>{error ? <Alert className="mt-5" tone="danger">{error}</Alert> : null}<form className="mt-8 space-y-5" onSubmit={async (event) => { event.preventDefault(); const data = new FormData(event.currentTarget); setBusy(true); setError(''); try { if (!requested) { await apiRequest('/auth/password-recovery/request', { method: 'POST', retryAuth: false, body: JSON.stringify({ email }) }); setRequested(true); } else { await apiRequest('/auth/password-recovery/reset', { method: 'POST', retryAuth: false, body: JSON.stringify({ email, code: data.get('code'), newPassword: data.get('password') }) }); navigate('/login', { replace: true }); } } catch (reason) { setError(reason instanceof Error ? reason.message : (reason as { message?: string }).message ?? 'Password reset failed'); } finally { setBusy(false); } }}><FormField label="Email"><Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={requested}/></FormField>{requested ? <><FormField label="Reset code"><Input name="code" inputMode="numeric" maxLength={6} required/></FormField><FormField label="New password"><PasswordInput name="password" minLength={12} autoComplete="new-password" required/></FormField></> : null}<Button className="w-full" loading={busy}>{requested ? 'Reset password' : 'Send reset code'}</Button></form><p className="mt-6 text-center"><Link className="font-semibold text-brand" to="/login">Back to login</Link></p></AuthShell>;
}
