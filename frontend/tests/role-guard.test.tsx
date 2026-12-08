import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FilterBar } from '../app/components/FilterBar';
import { RoleGuard } from '../app/components/RoleGuard';
import { AuthSession, SESSION_KEY } from '../app/lib/session';

const replaceMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
}));

describe('RoleGuard y FilterBar', () => {
  beforeEach(() => {
    localStorage.clear();
    replaceMock.mockReset();
  });

  it('redirige a /auth/login cuando no existe sesión activa', async () => {
    render(
      <RoleGuard allowedRoles={['ROLE_ADMIN', 'ROLE_SUPERVISOR']}>
        <div>Panel Protegido</div>
      </RoleGuard>,
    );

    expect(screen.queryByText('Panel Protegido')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/auth/login');
    });
  });

  it('redirige al dashboard correspondiente cuando el rol no tiene permiso', async () => {
    const citizenSession: AuthSession = {
      accessToken: 'token-cit',
      expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
      redirectTo: '/dashboard-ciudadano',
      user: {
        id: 'u-cit-1',
        email: 'ciudadano@correo.com',
        firstName: 'Ana',
        lastName: 'Gómez',
        role: 'ROLE_CITIZEN',
        roleLabel: 'Ciudadano',
        permissions: ['reports:create'],
        departmentId: null,
      },
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(citizenSession));

    render(
      <RoleGuard allowedRoles={['ROLE_ADMIN', 'ROLE_SUPERVISOR']}>
        <div>Panel Admin</div>
      </RoleGuard>,
    );

    expect(screen.queryByText('Panel Admin')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/dashboard-ciudadano');
    });
  });

  it('renderiza contenido protegido cuando el rol está autorizado', () => {
    const supervisorSession: AuthSession = {
      accessToken: 'token-sup',
      expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
      redirectTo: '/dashboard-admins',
      user: {
        id: 'u-sup-1',
        email: 'admin@simas.com.mx',
        firstName: 'Erik',
        lastName: 'Ayala',
        role: 'ROLE_SUPERVISOR',
        roleLabel: 'Supervisor SIMAS',
        permissions: ['reports:read'],
        departmentId: 'dept-sim',
      },
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(supervisorSession));

    render(
      <RoleGuard allowedRoles={['ROLE_ADMIN', 'ROLE_SUPERVISOR']}>
        <div>Contenido Operativo SIMAS</div>
      </RoleGuard>,
    );

    expect(screen.getByText('Contenido Operativo SIMAS')).toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it('dispara callbacks de búsqueda, filtros select y semáforos SLA en FilterBar', () => {
    const onSearchChange = vi.fn();
    const onRiskChange = vi.fn();
    const onSlaChange = vi.fn();

    render(
      <FilterBar
        searchQuery=""
        onSearchChange={onSearchChange}
        colonias={['Col. Centro', 'Col. Navarro']}
        selectedColonia="Todas las colonias"
        onColoniaChange={vi.fn()}
        crews={[]}
        selectedCrewId="all"
        onCrewChange={vi.fn()}
        selectedRisk="ALL"
        onRiskChange={onRiskChange}
        minUpvotes={0}
        onMinUpvotesChange={vi.fn()}
        datePreset="all"
        onDatePresetChange={vi.fn()}
        selectedSla="all"
        onSlaChange={onSlaChange}
        criticalCount={3}
        atRiskCount={2}
        onTimeCount={5}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText(/Buscar folio/i), {
      target: { value: 'SIM-2026' },
    });
    expect(onSearchChange).toHaveBeenCalledWith('SIM-2026');

    fireEvent.change(screen.getByLabelText(/Filtrar por nivel de riesgo/i), {
      target: { value: 'CRITICO' },
    });
    expect(onRiskChange).toHaveBeenCalledWith('CRITICO');

    fireEvent.click(screen.getByRole('button', { name: /3 críticos/i }));
    expect(onSlaChange).toHaveBeenCalledWith('critico');
  });
});
