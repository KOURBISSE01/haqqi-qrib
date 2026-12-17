import { useEffect, useState } from 'react';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { auth } from './lib/firebase';
import ExtendedApp from './ExtendedApp';
import Login from './views/Login';
import './styles.css';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  if (loading) {
    return (
      <div className="auth-loading">
        <p>Chargement…</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <ExtendedApp currentUser={user} onSignOut={() => signOut(auth)} />
  );
}
