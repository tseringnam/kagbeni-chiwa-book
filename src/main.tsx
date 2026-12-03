import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { backend } from './backend';
import './styles.css';

type Access =
  | { status: 'loading' | 'signed-out' | 'unapproved' | 'error' }
  | { status: 'approved'; userName: string };

const returnUrl = new URL('/', window.location.origin).href;

// async function getAccess(): Promise<Access> {
//   const { data: { session } } = await backend.auth.getSession();
//   if (!session) return { status: 'signed-out' };

//   const { data, error } = await backend.from('community_access').select('role').maybeSingle();
//   if (error) throw error;
//   if (!data) return { status: 'unapproved' };
//   return { status: 'approved', userName: session.user.email ?? 'Community member' };
// }



async function getAccess(): Promise<Access> {
  const { data: { session } } = await backend.auth.getSession();

  if (!session) return { status: 'signed-out' };

  // Skip manual approval in preview environment
  const skipApproval =
    import.meta.env.VITE_SKIP_APPROVAL === 'true';

  if (skipApproval) {
    return {
      status: 'approved',
      userName: session.user.email ?? 'Community member'
    };
  }

  // Require approval in production
  const { data, error } = await backend
    .from('community_access')
    .select('role')
    .maybeSingle();

  if (error) throw error;
  if (!data) return { status: 'unapproved' };

  return {
    status: 'approved',
    userName: session.user.email ?? 'Community member'
  };
}

function CommunityBook() {
  const [access, setAccess] = useState<Access>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    getAccess().then(
      (result) => { if (active) setAccess(result); },
      () => { if (active) setAccess({ status: 'error' }); },
    );
    return () => { active = false; };
  }, []);

  async function signOut() {
    try {
      const { error } = await backend.auth.signOut();
      if (error) throw error;
      setAccess({ status: 'signed-out' });
    } catch {
      setAccess({ status: 'error' });
    }
  }

  if (access.status === 'approved') {
    return <App userName={access.userName} signOut={() => void signOut()} />;
  }

  return <main className="auth-shell">
    <section className="panel auth-card">
      <h1>Kagbeni Chiwa Book</h1>
      {access.status === 'loading' && <p role="status">Checking your session…</p>}
      {access.status === 'signed-out' && <>
        <p>Sign in to open the community archive.</p>
        <button className="button button-primary" onClick={() => {
          window.location.assign(backend.auth.hostedSignInUrl({ redirectUri: returnUrl }));
        }}>Sign in</button>
      </>}
      {access.status === 'unapproved' && <>
        <p>Your account is awaiting approval. Contact a community administrator for access.</p>
        <button className="button button-soft" onClick={() => void signOut()}>Sign out</button>
      </>}
      {access.status === 'error' && <>
        <p role="alert">Could not check your account. Try reloading the page.</p>
        <button className="button button-soft" onClick={() => window.location.reload()}>Reload</button>
        <button className="button button-soft" onClick={() => void signOut()}>Sign out</button>
      </>}
    </section>
  </main>;
}

createRoot(document.getElementById('root')!).render(<CommunityBook />);
