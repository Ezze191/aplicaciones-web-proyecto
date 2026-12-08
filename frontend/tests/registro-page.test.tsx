import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_STORAGE_KEY } from '../app/lib/api';
import RegisterPage from '../app/registro/page';

const { replaceMock, swalFireMock } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  swalFireMock: vi.fn().mockResolvedValue({ isConfirmed: true }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
}));

vi.mock('next/image', () => ({
  default: (
    props: React.ImgHTMLAttributes<HTMLImageElement> & {
      priority?: boolean;
      fill?: boolean;
    },
  ) => {
    const rest = { ...props };
    delete rest.priority;
    delete rest.fill;
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...rest} alt={rest.alt ?? ''} />;
  },
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('sweetalert2', () => ({
  default: {
    mixin: () => ({
      fire: swalFireMock,
    }),
  },
}));

describe('RegisterPage (/registro)', () => {
  beforeEach(() => {
    localStorage.clear();
    replaceMock.mockReset();
    swalFireMock.mockClear();
  });

  it('renderiza campos obligatorios y mantiene el botón deshabilitado hasta aceptar términos', () => {
    render(<RegisterPage />);

    expect(screen.getByText('Crear cuenta ciudadana')).toBeInTheDocument();
    expect(screen.getByLabelText(/Nombre\(s\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Apellido Paterno/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Correo Electrónico/i)).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Completar Registro/i });
    expect(submitBtn).toBeDisabled();

    const termsCheckbox = screen.getByRole('checkbox');
    fireEvent.click(termsCheckbox);
    expect(submitBtn).toBeEnabled();
  });

  it('valida contraseñas distintas y muestra alerta sin llamar al backend', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/Nombre\(s\)/i), {
      target: { value: 'Juan' },
    });
    fireEvent.change(screen.getByLabelText(/Apellido Paterno/i), {
      target: { value: 'Pérez' },
    });
    fireEvent.change(screen.getByLabelText(/Correo Electrónico/i), {
      target: { value: 'juan@correo.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Contraseña/i), {
      target: { value: 'ClaveSegura2026!' },
    });
    fireEvent.change(screen.getByLabelText(/Confirmar Contraseña/i), {
      target: { value: 'OtraClave2026!' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Completar Registro/i }));

    await waitFor(() => {
      expect(swalFireMock).toHaveBeenCalledWith(
        expect.objectContaining({
          icon: 'error',
          text: 'Las contraseñas no coinciden.',
        }),
      );
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('envía POST /auth/register, guarda sesión y redirige a /dashboard-ciudadano', async () => {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = btoa(
      JSON.stringify({
        sub: 'cit-1',
        role: 'ROLE_CITIZEN',
        exp: Math.floor(Date.now() / 1000) + 1800,
      }),
    );
    const fakeToken = `${header}.${payload}.sig`;

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        accessToken: fakeToken,
        user: {
          id: 'cit-1',
          email: 'juan@correo.com',
          firstName: 'Juan',
          lastName: 'Pérez López',
          role: 'ROLE_CITIZEN',
          roleLabel: 'Ciudadano',
          permissions: ['reports:create'],
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/Nombre\(s\)/i), {
      target: { value: 'Juan' },
    });
    fireEvent.change(screen.getByLabelText(/Apellido Paterno/i), {
      target: { value: 'Pérez' },
    });
    fireEvent.change(screen.getByLabelText(/Apellido Materno/i), {
      target: { value: 'López' },
    });
    fireEvent.change(screen.getByLabelText(/Correo Electrónico/i), {
      target: { value: 'juan@correo.com' },
    });
    fireEvent.change(screen.getByLabelText(/Teléfono Móvil/i), {
      target: { value: '8711234567' },
    });
    fireEvent.change(screen.getByLabelText(/^Contraseña/i), {
      target: { value: 'ClaveSegura2026!' },
    });
    fireEvent.change(screen.getByLabelText(/Confirmar Contraseña/i), {
      target: { value: 'ClaveSegura2026!' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Completar Registro/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/auth/register'),
        expect.objectContaining({ method: 'POST' }),
      );
      expect(replaceMock).toHaveBeenCalledWith('/dashboard-ciudadano');
    });

    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe(fakeToken);
  });
});
