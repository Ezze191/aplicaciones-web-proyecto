import { DataSource } from 'typeorm';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsService', () => {
  const departmentsRows = [
    {
      id: 'dept-sim',
      code: 'SIM',
      name: 'SIMAS',
      color_hex: '#0284C7',
      total: '3',
      resolved: '1',
      pending: '2',
    },
    {
      id: 'dept-obp',
      code: 'OBP',
      name: 'Obras Públicas',
      color_hex: '#EA580C',
      total: '2',
      resolved: '0',
      pending: '2',
    },
  ];

  const reportRows = [
    {
      id: 'r-1',
      folio: 'SIM-2026-0001',
      lat: 25.5592,
      lng: -103.4321,
      upvotes_count: 4,
      risk_level: 'ALTO',
      current_status: 'ASIGNADO',
      department_id: 'dept-sim',
      department_code: 'SIM',
      department_name: 'SIMAS',
      department_color: '#0284C7',
      address_reference:
        'Blvd. Independencia #1450, Col. Navarro, Torreón, Coah.',
    },
    {
      id: 'r-2',
      folio: 'SIM-2026-0002',
      lat: 25.559,
      lng: -103.432,
      upvotes_count: 2,
      risk_level: 'MEDIO',
      current_status: 'RESUELTO',
      department_id: 'dept-sim',
      department_code: 'SIM',
      department_name: 'SIMAS',
      department_color: '#0284C7',
      address_reference: 'Calle Río Nazas #100, Col. Navarro, Torreón, Coah.',
    },
    {
      id: 'r-3',
      folio: 'SIM-2026-0003',
      lat: 25.5439,
      lng: -103.4616,
      upvotes_count: 1,
      risk_level: 'CRITICO',
      current_status: 'REGISTRADO',
      department_id: 'dept-sim',
      department_code: 'SIM',
      department_name: 'SIMAS',
      department_color: '#0284C7',
      address_reference:
        'Av. Morelos, Col. Primero de Cobián Centro, Torreón, Coah.',
    },
    {
      id: 'r-4',
      folio: 'OBP-2026-0001',
      lat: 25.5591,
      lng: -103.4318,
      upvotes_count: 5,
      risk_level: 'ALTO',
      current_status: 'REGISTRADO',
      department_id: 'dept-obp',
      department_code: 'OBP',
      department_name: 'Obras Públicas',
      department_color: '#EA580C',
      address_reference:
        'Blvd. Independencia #1500, Col. Navarro, Torreón, Coah.',
    },
  ];

  const createMockDataSource = () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([
        {
          total_reports: '4',
          resolved_reports: '1',
          pending_reports: '3',
          rejected_reports: '0',
          avg_resolution_hours: '12.5',
          total_upvotes: '8',
          sla_on_time: '1',
        },
      ])
      .mockResolvedValueOnce(departmentsRows)
      .mockResolvedValueOnce([
        { status: 'REGISTRADO', count: '2' },
        { status: 'ASIGNADO', count: '1' },
        { status: 'RESUELTO', count: '1' },
      ])
      .mockResolvedValueOnce([
        { risk_level: 'ALTO', count: '2' },
        { risk_level: 'CRITICO', count: '1' },
        { risk_level: 'MEDIO', count: '1' },
      ])
      .mockResolvedValueOnce(reportRows)
      .mockResolvedValueOnce([{ count: '3' }]);

    return { query } as unknown as DataSource;
  };

  it('aggregates top colonias per department and overall for ROLE_ADMIN', async () => {
    const service = new AnalyticsService(createMockDataSource());
    const adminUser: AuthenticatedUser = {
      id: 'admin-1',
      email: 'admin@torreon.gob.mx',
      firstName: 'Admin',
      lastName: 'General',
      role: 'ROLE_ADMIN',
      departmentId: null,
      departmentCode: null,
    };

    const result = await service.getDashboard(adminUser);

    expect(result.coloniasByDepartment).toHaveLength(2);
    const simasStats = result.coloniasByDepartment.find(
      (d) => d.departmentCode === 'SIM',
    );
    expect(simasStats?.topColonia).toBe('Navarro');
    expect(simasStats?.topColoniaCount).toBe(2);
    expect(simasStats?.colonias[0]).toMatchObject({
      colonia: 'Navarro',
      total: 2,
      pending: 1,
      resolved: 1,
      upvotes: 6,
      sharePct: 66.7,
    });

    expect(result.topColonias[0]).toMatchObject({
      colonia: 'Navarro',
      total: 3,
      pending: 2,
      resolved: 1,
    });
    expect(result.topColonias[0].byDepartment).toHaveLength(2);
  });

  it('scopes coloniasByDepartment and byDepartment to supervisor department automatically', async () => {
    const mockDs = createMockDataSource();
    const service = new AnalyticsService(mockDs);
    const simasSupervisor: AuthenticatedUser = {
      id: 'sup-sim',
      email: 'supervisor.simas@torreon.gob.mx',
      firstName: 'Supervisor',
      lastName: 'SIMAS',
      role: 'ROLE_SUPERVISOR',
      departmentId: 'dept-sim',
      departmentCode: 'SIM',
    };

    const result = await service.getDashboard(simasSupervisor);

    expect(result.byDepartment).toHaveLength(1);
    expect(result.byDepartment[0].code).toBe('SIM');
    expect(result.coloniasByDepartment).toHaveLength(1);
    expect(result.coloniasByDepartment[0].departmentCode).toBe('SIM');
  });
});
