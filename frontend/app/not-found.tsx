'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AppLoader } from './components/AppLoader';
import { getRedirectForRole, getStoredSession } from './lib/auth';

export default function NotFoundPage() {
  const router = useRouter();

  useEffect(() => {
    const { token, user } = getStoredSession();
    if (token && user) {
      router.replace(getRedirectForRole(user.role));
    } else {
      router.replace('/auth/login');
    }
  }, [router]);

  return (
    <AppLoader
      title="Redirigiendo..."
      subtitle="Verificando acceso y permisos de tu sesión"
    />
  );
}
