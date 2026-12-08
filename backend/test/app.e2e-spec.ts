jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));

import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';
import { DatabaseHealthController } from '../src/database/database-health.controller';

describe('App & Health (e2e)', () => {
  let app: INestApplication<App>;
  const mockDataSource = {
    query: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AppController, DatabaseHealthController],
      providers: [
        AppService,
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET / returns health greeting 200', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('GET /health/db returns PostgreSQL + PostGIS status when connected', async () => {
    mockDataSource.query
      .mockResolvedValueOnce([
        { database: 'siu_db', user_name: 'postgres', postgis_enabled: true },
      ])
      .mockResolvedValueOnce([{ postgis_version: '3.4 USE_GEOS=1' }]);

    const res = await request(app.getHttpServer())
      .get('/health/db')
      .expect(200);

    expect(res.body).toEqual({
      status: 'ok',
      database: 'siu_db',
      user: 'postgres',
      postgisEnabled: true,
      postgisVersion: '3.4 USE_GEOS=1',
    });
  });

  it('GET /health/db returns 503 Service Unavailable when database fails', async () => {
    mockDataSource.query.mockRejectedValueOnce(new Error('Connection refused'));

    const res = await request(app.getHttpServer())
      .get('/health/db')
      .expect(503);

    expect(res.body.message).toContain('No se pudo conectar a PostgreSQL');
  });
});
