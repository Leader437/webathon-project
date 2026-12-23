import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { todayKarachi, addDays } from '../src/common/utils/dates';
import { PrismaService } from '../src/prisma/prisma.service';

const CSRF = { 'X-Requested-With': 'wapsiload' };
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

describe('WapsiLoad API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let http: ReturnType<typeof request>;
  const city: Record<string, number> = {};
  let phoneSeq = 1000000;

  async function register(role: 'SHIPPER' | 'CARRIER') {
    const phone = `0300${phoneSeq++}`;
    const agent = request.agent(app.getHttpServer());
    const res = await agent
      .post('/api/auth/register')
      .set(CSRF)
      .send({ fullName: `${role} Test`, phone, password: 'pass1234', role });
    expect(res.status).toBe(201);
    return agent;
  }

  async function postTrip(carrier: request.Agent, capacityKg = 1000) {
    const res = await carrier
      .post('/api/trips')
      .set(CSRF)
      .send({
        truckType: 'MAZDA',
        truckRegNo: 'LES-1234',
        capacityKg,
        stopCityIds: [city.Lahore, city.Multan, city.Karachi],
        departureDate: addDays(todayKarachi(), 1),
        ratePerKgPaisa: 900,
      });
    expect(res.status).toBe(201);
    return res.body as { id: string };
  }

  const shipmentBody = (tripId: string, weightKg: number) => ({
    tripId,
    pickupCityId: city.Multan,
    dropCityId: city.Karachi,
    weightKg,
    goodsCategory: 'GENERAL',
    goodsDescription: 'Boxes',
    pickupAddress: 'Hall Road',
    dropAddress: 'SITE Area',
    receiverName: 'Bilal',
    receiverPhone: '03211234567',
  });

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    http = request(app.getHttpServer());

    await prisma.$executeRawUnsafe(
      'TRUNCATE password_resets, support_tickets, carrier_verifications, route_alerts, reviews, carrier_payments, notifications, admin_actions, delivery_proofs, shipment_events, trip_check_ins, shipments, trip_stops, trips, users, cities RESTART IDENTITY CASCADE',
    );
    for (const [name, lat, lng] of [
      ['Lahore', 31.5204, 74.3587],
      ['Multan', 30.1575, 71.5249],
      ['Karachi', 24.8607, 67.0011],
    ] as const) {
      const c = await prisma.city.create({
        data: {
          name,
          nameUr: name,
          slug: name.toLowerCase(),
          province: 'PUNJAB',
          latitude: lat,
          longitude: lng,
        },
      });
      city[name] = c.id;
    }
  });

  afterAll(async () => {
    await app.close();
  });

  describe('platform', () => {
    it('GET /api/health reports db up', async () => {
      await http.get('/api/health').expect(200, { status: 'ok', db: 'up' });
    });

    it('GET /api/cities is public and sorted', async () => {
      const res = await http.get('/api/cities').expect(200);
      expect(res.body.map((c: { name: string }) => c.name)).toEqual([
        'Karachi',
        'Lahore',
        'Multan',
      ]);
      expect(typeof res.body[0].latitude).toBe('number');
    });

    it('unknown route → 404 envelope', async () => {
      const res = await http.get('/api/nope').expect(404);
      expect(res.body).toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
    });
  });

  describe('auth', () => {
    it('rejects mutating requests without the CSRF header', async () => {
      const res = await http
        .post('/api/auth/login')
        .send({ phone: '03001234567', password: 'x' })
        .expect(403);
      expect(res.body.code).toBe('FORBIDDEN');
    });

    it('validates register input with field errors', async () => {
      const res = await http
        .post('/api/auth/register')
        .set(CSRF)
        .send({ fullName: 'A', phone: '123', password: 'short', role: 'ADMIN' })
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
      expect(Object.keys(res.body.details.fields).sort()).toEqual([
        'fullName',
        'password',
        'phone',
        'role',
      ]);
    });

    it('registers, sets an httpOnly cookie, never returns the password hash', async () => {
      const res = await http
        .post('/api/auth/register')
        .set(CSRF)
        .send({
          fullName: 'Cookie Test',
          phone: '03009999999',
          password: 'pass1234',
          role: 'SHIPPER',
        })
        .expect(201);
      expect(res.body.user).toMatchObject({
        phone: '+923009999999',
        role: 'SHIPPER',
        businessName: null,
      });
      expect(JSON.stringify(res.body)).not.toMatch(/password/i);
      const cookie = String(res.headers['set-cookie']);
      expect(cookie).toMatch(/access_token=/);
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Lax/);
    });

    it('duplicate phone → 409 ALREADY_EXISTS; wrong password → 401 INVALID_CREDENTIALS', async () => {
      await http
        .post('/api/auth/register')
        .set(CSRF)
        .send({
          fullName: 'Dup',
          phone: '+923009999999',
          password: 'pass1234',
          role: 'CARRIER',
        })
        .expect(409);
      const res = await http
        .post('/api/auth/login')
        .set(CSRF)
        .send({ phone: '03009999999', password: 'wrong999' })
        .expect(401);
      expect(res.body.code).toBe('INVALID_CREDENTIALS');
    });

    it('protects routes and enforces roles', async () => {
      expect((await http.get('/api/auth/me').expect(401)).body.code).toBe(
        'UNAUTHENTICATED',
      );
      const shipper = await register('SHIPPER');
      expect((await shipper.get('/api/trips/mine').expect(403)).body.code).toBe(
        'FORBIDDEN',
      );
      await shipper.get('/api/auth/me').expect(200);
      await shipper.post('/api/auth/logout').set(CSRF).expect(204);
      await shipper.get('/api/auth/me').expect(401);
    });
  });

  describe('booking rules', () => {
    it('rejects bookings against the route order', async () => {
      const carrier = await register('CARRIER');
      const trip = await postTrip(carrier);
      const shipper = await register('SHIPPER');
      const res = await shipper
        .post('/api/shipments')
        .set(CSRF)
        .send({
          ...shipmentBody(trip.id, 100),
          pickupCityId: city.Karachi,
          dropCityId: city.Multan,
        })
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
    });

    it('never overbooks a truck under concurrent accepts', async () => {
      const carrier = await register('CARRIER');
      const trip = await postTrip(carrier, 1000);
      const ids: string[] = [];
      for (let i = 0; i < 3; i++) {
        const shipper = await register('SHIPPER');
        const res = await shipper
          .post('/api/shipments')
          .set(CSRF)
          .send(shipmentBody(trip.id, 600))
          .expect(201);
        ids.push(res.body.id);
      }
      const results = await Promise.all(
        ids.map((id) => carrier.post(`/api/shipments/${id}/accept`).set(CSRF)),
      );
      const statuses = results.map((r) => r.status).sort();
      expect(statuses).toEqual([200, 409, 409]);
      for (const r of results.filter((x) => x.status === 409)) {
        expect(r.body.code).toBe('CAPACITY_EXCEEDED');
        expect(r.body.details).toEqual({ availableKg: 400 });
      }
      const t = await prisma.trip.findUniqueOrThrow({ where: { id: trip.id } });
      expect(t.bookedKg).toBe(600);
    });

    it('runs the full lifecycle: request → accept → pickup → start → check-in → deliver → track', async () => {
      const carrier = await register('CARRIER');
      const shipper = await register('SHIPPER');
      const trip = await postTrip(carrier, 2000);

      const search = await shipper
        .get('/api/search/trips')
        .query({
          originCityId: city.Multan,
          destinationCityId: city.Karachi,
          date: addDays(todayKarachi(), 1),
          weightKg: 500,
        })
        .expect(200);
      const hit = search.body.find(
        (r: { trip: { id: string } }) => r.trip.id === trip.id,
      );
      expect(hit.trip.truckRegNo).toBe('LES-••34');
      expect(hit.trip.driverPhone).toBeNull();
      expect(hit.quote.freightPaisa).toBe(500 * 900);

      const created = await shipper
        .post('/api/shipments')
        .set(CSRF)
        .send(shipmentBody(trip.id, 500))
        .expect(201);
      const id = created.body.id as string;
      expect(created.body).toMatchObject({
        status: 'REQUESTED',
        otpCode: null,
        trackingToken: null,
      });
      expect(created.body.carrier.phone).toBeNull();
      expect(
        created.body.pricing.commissionPaisa +
          created.body.pricing.carrierPayoutPaisa,
      ).toBe(450000);
      await shipper
        .post('/api/shipments')
        .set(CSRF)
        .send(shipmentBody(trip.id, 10))
        .expect(409);

      await carrier.post(`/api/shipments/${id}/accept`).set(CSRF).expect(200);
      const view = await shipper.get(`/api/shipments/${id}`).expect(200);
      expect(view.body.otpCode).toMatch(/^\d{6}$/);
      const otp = view.body.otpCode as string;
      const token = view.body.trackingToken as string;
      expect(
        (await carrier.get(`/api/shipments/${id}`).expect(200)).body.otpCode,
      ).toBeNull();

      await carrier.post(`/api/shipments/${id}/pickup`).set(CSRF).expect(200);
      await carrier.post(`/api/trips/${trip.id}/start`).set(CSRF).expect(200);
      await carrier
        .post(`/api/trips/${trip.id}/check-ins`)
        .set(CSRF)
        .send({ cityId: city.Multan })
        .expect(201);
      expect((await shipper.get(`/api/shipments/${id}`)).body.status).toBe(
        'IN_TRANSIT',
      );

      const wrong = await carrier
        .post(`/api/shipments/${id}/deliver`)
        .set(CSRF)
        .field('otp', otp === '000000' ? '111111' : '000000')
        .attach('photo', PNG, { filename: 'p.png', contentType: 'image/png' })
        .expect(422);
      expect(wrong.body).toMatchObject({
        code: 'OTP_INCORRECT',
        details: { attemptsLeft: 4 },
      });

      const done = await carrier
        .post(`/api/shipments/${id}/deliver`)
        .set(CSRF)
        .field('otp', otp)
        .attach('photo', PNG, { filename: 'p.png', contentType: 'image/png' })
        .expect(200);
      expect(done.body).toMatchObject({
        status: 'DELIVERED',
        hasDeliveryProof: true,
        otpCode: null,
      });
      expect((await carrier.get(`/api/trips/${trip.id}`)).body.status).toBe(
        'COMPLETED',
      );

      const track = await http.get(`/api/tracking/${token}`).expect(200);
      expect(
        track.body.timeline.map((e: { status: string }) => e.status),
      ).toEqual([
        'REQUESTED',
        'ACCEPTED',
        'PICKED_UP',
        'IN_TRANSIT',
        'DELIVERED',
      ]);
      expect(JSON.stringify(track.body)).not.toMatch(/\+92|otp|Paisa|Address/);
      const proof = await http.get(`/api/tracking/${token}/proof`).expect(200);
      expect(proof.headers['content-type']).toBe('image/png');

      const dash = await carrier.get('/api/dashboard/carrier').expect(200);
      expect(dash.body.totalEarningsPaisa).toBe(
        created.body.pricing.carrierPayoutPaisa,
      );
      expect(dash.body.earningsByMonth).toHaveLength(6);
    });

    it('shipper cancel of an accepted shipment releases capacity', async () => {
      const carrier = await register('CARRIER');
      const shipper = await register('SHIPPER');
      const trip = await postTrip(carrier);
      const id = (
        await shipper
          .post('/api/shipments')
          .set(CSRF)
          .send(shipmentBody(trip.id, 300))
      ).body.id as string;
      await carrier.post(`/api/shipments/${id}/accept`).set(CSRF).expect(200);
      expect((await carrier.get(`/api/trips/${trip.id}`)).body.bookedKg).toBe(
        300,
      );
      await shipper
        .post(`/api/shipments/${id}/cancel`)
        .set(CSRF)
        .send({ reason: 'Plans changed' })
        .expect(200);
      expect((await carrier.get(`/api/trips/${trip.id}`)).body.bookedKg).toBe(
        0,
      );
    });
  });
  describe('post-MVP additive endpoints', () => {
    it('OTP regeneration unlocks a locked delivery (shipper only)', async () => {
      const carrier = await register('CARRIER');
      const shipper = await register('SHIPPER');
      const trip = await postTrip(carrier);
      const id = (
        await shipper
          .post('/api/shipments')
          .set(CSRF)
          .send(shipmentBody(trip.id, 100))
      ).body.id;
      // Not yet accepted → cannot regenerate.
      expect(
        (await shipper.post(`/api/shipments/${id}/otp/regenerate`).set(CSRF))
          .status,
      ).toBe(409);
      await carrier.post(`/api/shipments/${id}/accept`).set(CSRF).expect(200);
      await carrier.post(`/api/shipments/${id}/pickup`).set(CSRF).expect(200);
      const attempt = (code: string) =>
        carrier
          .post(`/api/shipments/${id}/deliver`)
          .set(CSRF)
          .field('otp', code)
          .attach('photo', PNG, {
            filename: 'p.png',
            contentType: 'image/png',
          });
      const old = (await shipper.get(`/api/shipments/${id}`)).body
        .otpCode as string;
      const bad = old === '000000' ? '111111' : '000000';
      for (let i = 0; i < 5; i++) await attempt(bad);
      expect((await attempt(old)).status).toBe(423);

      expect(
        (await carrier.post(`/api/shipments/${id}/otp/regenerate`).set(CSRF))
          .status,
      ).toBe(403);
      const regen = await shipper
        .post(`/api/shipments/${id}/otp/regenerate`)
        .set(CSRF)
        .expect(200);
      expect(regen.body.otpCode).toMatch(/^\d{6}$/);
      expect((await shipper.get(`/api/shipments/${id}`)).body.otpCode).toBe(
        regen.body.otpCode,
      );
      await attempt(regen.body.otpCode).expect(200);
    });

    it('shipment events: full history for parties, 403 for others', async () => {
      const carrier = await register('CARRIER');
      const shipper = await register('SHIPPER');
      const stranger = await register('SHIPPER');
      const trip = await postTrip(carrier);
      const id = (
        await shipper
          .post('/api/shipments')
          .set(CSRF)
          .send(shipmentBody(trip.id, 100))
      ).body.id;
      await carrier.post(`/api/shipments/${id}/accept`).set(CSRF).expect(200);
      const ev = await shipper.get(`/api/shipments/${id}/events`).expect(200);
      expect(ev.body).toEqual([
        expect.objectContaining({
          fromStatus: null,
          toStatus: 'REQUESTED',
          actorRole: 'SHIPPER',
        }),
        expect.objectContaining({
          fromStatus: 'REQUESTED',
          toStatus: 'ACCEPTED',
          actorRole: 'CARRIER',
        }),
      ]);
      await carrier.get(`/api/shipments/${id}/events`).expect(200);
      await stranger.get(`/api/shipments/${id}/events`).expect(403);
    });

    it('profile edit, public profile without private data', async () => {
      const carrier = await register('CARRIER');
      const me = await carrier
        .patch('/api/users/me')
        .set(CSRF)
        .send({
          fullName: 'Renamed Carrier',
          businessName: 'RC Logistics',
          email: 'RC@Example.com',
          homeCityId: city.Multan,
        })
        .expect(200);
      expect(me.body.user).toMatchObject({
        fullName: 'Renamed Carrier',
        businessName: 'RC Logistics',
        email: 'rc@example.com',
        homeCityId: city.Multan,
      });
      await carrier
        .patch('/api/users/me')
        .set(CSRF)
        .send({ businessName: '' })
        .expect(200);
      expect(
        (await carrier.get('/api/auth/me')).body.user.businessName,
      ).toBeNull();
      await carrier
        .patch('/api/users/me')
        .set(CSRF)
        .send({ role: 'ADMIN' })
        .expect(400);
      await carrier
        .patch('/api/users/me')
        .set(CSRF)
        .send({ homeCityId: 99999 })
        .expect(400);

      const other = await register('SHIPPER');
      const dup = await other
        .patch('/api/users/me')
        .set(CSRF)
        .send({ email: 'rc@example.com' })
        .expect(409);
      expect(dup.body.code).toBe('ALREADY_EXISTS');

      const profile = await other
        .get(`/api/users/${me.body.user.id}/profile`)
        .expect(200);
      expect(profile.body).toMatchObject({
        fullName: 'Renamed Carrier',
        role: 'CARRIER',
        completedCount: 0,
      });
      expect(JSON.stringify(profile.body)).not.toMatch(
        /\+92|@example|phone|email/,
      );
      await other
        .get('/api/users/00000000-0000-4000-8000-000000000000/profile')
        .expect(404);
    });

    it('password change revokes other sessions and keeps this one', async () => {
      const phone = '03005550001';
      const a = request.agent(app.getHttpServer());
      await a
        .post('/api/auth/register')
        .set(CSRF)
        .send({
          fullName: 'Pw User',
          phone,
          password: 'first123',
          role: 'SHIPPER',
        })
        .expect(201);
      const b = request.agent(app.getHttpServer());
      await b
        .post('/api/auth/login')
        .set(CSRF)
        .send({ phone, password: 'first123' })
        .expect(200);
      // Make sure the change happens in a later second than b's token was issued.
      await new Promise((r) => setTimeout(r, 1100));

      const wrong = await a
        .patch('/api/users/me/password')
        .set(CSRF)
        .send({ currentPassword: 'nope1234', newPassword: 'second123' })
        .expect(401);
      expect(wrong.body.code).toBe('INVALID_CREDENTIALS');
      await a
        .patch('/api/users/me/password')
        .set(CSRF)
        .send({ currentPassword: 'first123', newPassword: 'weak' })
        .expect(400);
      await a
        .patch('/api/users/me/password')
        .set(CSRF)
        .send({ currentPassword: 'first123', newPassword: 'second123' })
        .expect(204);

      await a.get('/api/auth/me').expect(200); // this session got a fresh cookie
      const revoked = await b.get('/api/auth/me').expect(401); // other session is signed out
      expect(revoked.body.code).toBe('UNAUTHENTICATED');
      await http
        .post('/api/auth/login')
        .set(CSRF)
        .send({ phone, password: 'first123' })
        .expect(401);
      await http
        .post('/api/auth/login')
        .set(CSRF)
        .send({ phone, password: 'second123' })
        .expect(200);
    });

    it('PATCH /trips/:id edits an open trip with safety rules', async () => {
      const carrier = await register('CARRIER');
      const shipper = await register('SHIPPER');
      const trip = await postTrip(carrier, 1000);

      const edited = await carrier
        .patch(`/api/trips/${trip.id}`)
        .set(CSRF)
        .send({
          ratePerKgPaisa: 1100,
          driverName: 'Akram',
          notes: '',
          stopCityIds: [city.Lahore, city.Karachi],
        })
        .expect(200);
      expect(edited.body).toMatchObject({
        ratePerKgPaisa: 1100,
        driverName: 'Akram',
        notes: null,
      });
      expect(
        edited.body.stops.map((st: { city: { name: string } }) => st.city.name),
      ).toEqual(['Lahore', 'Karachi']);
      await shipper
        .patch(`/api/trips/${trip.id}`)
        .set(CSRF)
        .send({ notes: 'x' })
        .expect(403);
      await carrier
        .patch(`/api/trips/${trip.id}`)
        .set(CSRF)
        .send({ departureDate: '2020-01-01' })
        .expect(400);

      const body = {
        ...shipmentBody(trip.id, 600),
        pickupCityId: city.Lahore,
        dropCityId: city.Karachi,
      };
      const sid = (
        await shipper.post('/api/shipments').set(CSRF).send(body).expect(201)
      ).body.id;
      expect(
        (
          await carrier
            .patch(`/api/trips/${trip.id}`)
            .set(CSRF)
            .send({ stopCityIds: [city.Lahore, city.Multan] })
        ).status,
      ).toBe(409);
      await carrier.post(`/api/shipments/${sid}/accept`).set(CSRF).expect(200);

      const below = await carrier
        .patch(`/api/trips/${trip.id}`)
        .set(CSRF)
        .send({ capacityKg: 500 })
        .expect(409);
      expect(below.body).toMatchObject({
        code: 'CAPACITY_BELOW_BOOKED',
        details: { bookedKg: 600 },
      });
      await carrier
        .patch(`/api/trips/${trip.id}`)
        .set(CSRF)
        .send({ capacityKg: 600 })
        .expect(200);
      expect(
        (
          await carrier
            .patch(`/api/trips/${trip.id}`)
            .set(CSRF)
            .send({ departureDate: addDays(todayKarachi(), 3) })
        ).status,
      ).toBe(409);
      // Existing request keeps its price snapshot.
      expect(
        (await shipper.get(`/api/shipments/${sid}`)).body.pricing
          .ratePerKgPaisa,
      ).toBe(1100);
    });

    it('nearest city and check-in coordinates', async () => {
      const carrier = await register('CARRIER');
      const near = await carrier
        .get('/api/cities/nearest')
        .query({ lat: 30.2, lng: 71.45 })
        .expect(200);
      expect(near.body.city.name).toBe('Multan');
      expect(near.body.distanceKm).toBeLessThan(15);
      await carrier
        .get('/api/cities/nearest')
        .query({ lat: 51.5, lng: -0.12 })
        .expect(400);
      await http
        .get('/api/cities/nearest')
        .query({ lat: 30.2, lng: 71.45 })
        .expect(401);

      const trip = await postTrip(carrier);
      await carrier.post(`/api/trips/${trip.id}/start`).set(CSRF).expect(200);
      await carrier
        .post(`/api/trips/${trip.id}/check-ins`)
        .set(CSRF)
        .send({ cityId: city.Multan, latitude: 30.2, longitude: 71.45 })
        .expect(201);
      await carrier
        .post(`/api/trips/${trip.id}/check-ins`)
        .set(CSRF)
        .send({ cityId: city.Multan, latitude: 51.5, longitude: 71.45 })
        .expect(400);
      const row = await prisma.tripCheckIn.findFirstOrThrow({
        where: { tripId: trip.id },
      });
      expect(Number(row.latitude)).toBeCloseTo(30.2);
    });

    it('errors carry a request id that matches the response header', async () => {
      const res = await http
        .get('/api/auth/me')
        .set('X-Request-Id', 'test-req-12345')
        .expect(401);
      expect(res.headers['x-request-id']).toBe('test-req-12345');
      expect(res.body.requestId).toBe('test-req-12345');
      const gen = await http.get('/api/health');
      expect(gen.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    });
  });

  describe('admin panel', () => {
    let admin: request.Agent;
    let adminId: string;

    async function bookAccepted(weightKg = 200) {
      const carrier = await register('CARRIER');
      const shipper = await register('SHIPPER');
      const trip = await postTrip(carrier, 2000);
      const req = await shipper
        .post('/api/shipments')
        .set(CSRF)
        .send(shipmentBody(trip.id, weightKg))
        .expect(201);
      await carrier
        .post(`/api/shipments/${req.body.id}/accept`)
        .set(CSRF)
        .expect(200);
      return { carrier, shipper, trip, shipmentId: req.body.id as string };
    }

    beforeAll(async () => {
      const u = await prisma.user.create({
        data: {
          role: 'ADMIN',
          fullName: 'Ops Admin',
          phone: '+923458888888',
          passwordHash: await bcrypt.hash('admin-pass-1234', 4),
        },
      });
      adminId = u.id;
      admin = request.agent(app.getHttpServer());
      const res = await admin
        .post('/api/auth/login')
        .set(CSRF)
        .send({ phone: '03458888888', password: 'admin-pass-1234' })
        .expect(200);
      expect(res.body.user.role).toBe('ADMIN');
    });

    it('is closed to anonymous users and to shippers/carriers', async () => {
      await http.get('/api/admin/overview').expect(401);
      const shipper = await register('SHIPPER');
      const res = await shipper.get('/api/admin/users').expect(403);
      expect(res.body.code).toBe('FORBIDDEN');
      const carrier = await register('CARRIER');
      await carrier.get('/api/admin/overview').expect(403);
    });

    it('overview reports totals, pipeline money and a zero-filled daily series', async () => {
      await bookAccepted(300);
      const res = await admin.get('/api/admin/overview?days=7').expect(200);
      expect(res.body.range.days).toBe(7);
      expect(res.body.series).toHaveLength(7);
      expect(res.body.series[6].date).toBe(todayKarachi());
      expect(res.body.series[6].newShipments).toBeGreaterThanOrEqual(1);
      expect(res.body.totals.shipments.ACCEPTED).toBeGreaterThanOrEqual(1);
      expect(res.body.totals.pipelinePaisa).toBeGreaterThan(0);
      expect(res.body.totals.users.admins).toBe(1);
      expect(res.body.capacity.liveBookedKg).toBeGreaterThanOrEqual(300);
      expect(res.body.topRoutes[0]).toMatchObject({
        from: 'Multan',
        to: 'Karachi',
      });
      expect(res.body.attention).toEqual({
        otpLocked: expect.any(Number),
        staleRequests: expect.any(Number),
        overdueTrips: expect.any(Number),
        pendingPayments: expect.any(Number),
        pendingVerifications: expect.any(Number),
        openTickets: expect.any(Number),
        passwordResets: expect.any(Number),
      });
      await admin.get('/api/admin/overview?days=5').expect(400);
    });

    it('lists users with role filter, phone search and pagination', async () => {
      const res = await admin
        .get('/api/admin/users?role=CARRIER&pageSize=2')
        .expect(200);
      expect(res.body.pageSize).toBe(2);
      expect(res.body.items.length).toBeLessThanOrEqual(2);
      expect(res.body.total).toBeGreaterThanOrEqual(2);
      expect(
        res.body.items.every((u: { role: string }) => u.role === 'CARRIER'),
      ).toBe(true);
      const byPhone = await admin
        .get('/api/admin/users?q=0345%208888888')
        .expect(200);
      expect(byPhone.body.items.map((u: { id: string }) => u.id)).toEqual([
        adminId,
      ]);
      expect(byPhone.body.items[0]).not.toHaveProperty('passwordHash');
    });

    it('suspends and reactivates a user, revoking access immediately, with audit', async () => {
      const phone = `0300${phoneSeq++}`;
      const shipper = request.agent(app.getHttpServer());
      const reg = await shipper
        .post('/api/auth/register')
        .set(CSRF)
        .send({
          fullName: 'To Suspend',
          phone,
          password: 'pass1234',
          role: 'SHIPPER',
        })
        .expect(201);
      const id = reg.body.user.id as string;

      await admin
        .patch(`/api/admin/users/${id}/status`)
        .set(CSRF)
        .send({ isActive: false })
        .expect(400);
      const off = await admin
        .patch(`/api/admin/users/${id}/status`)
        .set(CSRF)
        .send({ isActive: false, reason: 'Fake bookings' })
        .expect(200);
      expect(off.body.isActive).toBe(false);
      expect(off.body.actions[0]).toMatchObject({
        action: 'USER_SUSPENDED',
        reason: 'Fake bookings',
        targetLabel: 'To Suspend',
        admin: { id: adminId },
      });
      await shipper.get('/api/auth/me').expect(401);
      await http
        .post('/api/auth/login')
        .set(CSRF)
        .send({ phone, password: 'pass1234' })
        .expect(401);
      await admin
        .patch(`/api/admin/users/${id}/status`)
        .set(CSRF)
        .send({ isActive: false, reason: 'again' })
        .expect(409);

      await admin
        .patch(`/api/admin/users/${id}/status`)
        .set(CSRF)
        .send({ isActive: true, reason: 'Verified by phone' })
        .expect(200);
      await http
        .post('/api/auth/login')
        .set(CSRF)
        .send({ phone, password: 'pass1234' })
        .expect(200);

      await admin
        .patch(`/api/admin/users/${adminId}/status`)
        .set(CSRF)
        .send({ isActive: false, reason: 'self' })
        .expect(403);
    });

    it('cancels a trip as admin: accepted shipments cancelled, kg released, audited', async () => {
      const { trip, shipmentId } = await bookAccepted(250);
      const list = await admin
        .get('/api/admin/trips?status=OPEN&q=les-1234')
        .expect(200);
      expect(
        list.body.items.some((t: { id: string }) => t.id === trip.id),
      ).toBe(true);
      const res = await admin
        .post(`/api/admin/trips/${trip.id}/cancel`)
        .set(CSRF)
        .send({ reason: 'Truck failed inspection' })
        .expect(200);
      expect(res.body.status).toBe('CANCELLED');
      expect(res.body.bookedKg).toBe(0);
      expect(res.body.shipments[0]).toMatchObject({
        id: shipmentId,
        status: 'CANCELLED',
      });
      expect(res.body.actions[0].targetLabel).toBe(
        'LES-1234 · Lahore → Karachi',
      );
      const ev = await admin
        .get(`/api/admin/shipments/${shipmentId}`)
        .expect(200);
      expect(ev.body.events.at(-1)).toMatchObject({
        toStatus: 'CANCELLED',
        actor: { id: adminId, role: 'ADMIN' },
      });
      await admin
        .post(`/api/admin/trips/${trip.id}/cancel`)
        .set(CSRF)
        .send({ reason: 'again' })
        .expect(409);
    });

    it('resets a locked delivery code without revealing it; shipper sees the new one', async () => {
      const { carrier, shipper, shipmentId } = await bookAccepted(100);
      await carrier
        .post(`/api/shipments/${shipmentId}/pickup`)
        .set(CSRF)
        .expect(200);
      const before = await shipper
        .get(`/api/shipments/${shipmentId}`)
        .expect(200);
      await prisma.shipment.update({
        where: { id: shipmentId },
        data: {
          otpFailedAttempts: 5,
          otpLockedUntil: new Date(Date.now() + 30 * 60_000),
        },
      });
      const locked = await admin
        .get('/api/admin/shipments?otpLocked=true')
        .expect(200);
      expect(locked.body.items.map((s: { id: string }) => s.id)).toContain(
        shipmentId,
      );

      const res = await admin
        .post(`/api/admin/shipments/${shipmentId}/otp/reset`)
        .set(CSRF)
        .send({ reason: 'Receiver mistyped code' })
        .expect(200);
      expect(res.body.otpLocked).toBe(false);
      expect(res.body.otpLockedUntil).toBeNull();
      expect(res.body).not.toHaveProperty('otpCode');
      expect(JSON.stringify(res.body)).not.toContain(before.body.otpCode);
      const after = await shipper
        .get(`/api/shipments/${shipmentId}`)
        .expect(200);
      expect(after.body.otpCode).toMatch(/^\d{6}$/);
      expect(after.body.otpCode).not.toBe(before.body.otpCode);
    });

    it('cancels an accepted shipment and releases its kg', async () => {
      const { trip, shipmentId } = await bookAccepted(400);
      const res = await admin
        .post(`/api/admin/shipments/${shipmentId}/cancel`)
        .set(CSRF)
        .send({ reason: 'Prohibited goods' })
        .expect(200);
      expect(res.body.status).toBe('CANCELLED');
      expect(res.body.statusReason).toContain('Prohibited goods');
      const t = await prisma.trip.findUniqueOrThrow({ where: { id: trip.id } });
      expect(t.bookedKg).toBe(0);
      await admin.get(`/api/admin/shipments/${shipmentId}/proof`).expect(404);
    });

    it('audit log lists every action newest first and filters by target type', async () => {
      const all = await admin.get('/api/admin/audit').expect(200);
      expect(all.body.items.map((a: { action: string }) => a.action)).toEqual([
        'SHIPMENT_CANCELLED',
        'SHIPMENT_OTP_RESET',
        'TRIP_CANCELLED',
        'USER_REACTIVATED',
        'USER_SUSPENDED',
      ]);
      const trips = await admin
        .get('/api/admin/audit?targetType=TRIP')
        .expect(200);
      expect(trips.body.total).toBe(1);
      await admin.get('/api/admin/users/not-a-uuid').expect(400);
    });
  });
  describe('direct bookings, live check-ins and the timed code lock', () => {
    const directBody = (weightKg: number) => ({
      partyName: 'Haji Rafiq Traders',
      partyPhone: '0301 2223334',
      pickupCityId: city.Multan,
      dropCityId: city.Karachi,
      weightKg,
      goodsCategory: 'TEXTILES',
      goodsDescription: 'Cloth bales',
      pickupAddress: 'Hussain Agahi',
      dropAddress: 'Jodia Bazar',
      receiverName: 'Rafiq',
      receiverPhone: '03215556667',
    });

    async function pickedUp() {
      const carrier = await register('CARRIER');
      const shipper = await register('SHIPPER');
      const trip = await postTrip(carrier, 2000);
      const req = await shipper
        .post('/api/shipments')
        .set(CSRF)
        .send(shipmentBody(trip.id, 100))
        .expect(201);
      const id = req.body.id as string;
      await carrier.post(`/api/shipments/${id}/accept`).set(CSRF).expect(200);
      await carrier.post(`/api/shipments/${id}/pickup`).set(CSRF).expect(200);
      const otp = (await shipper.get(`/api/shipments/${id}`)).body
        .otpCode as string;
      return { carrier, shipper, trip, id, otp };
    }

    const deliver = (carrier: request.Agent, id: string, otp: string) =>
      carrier
        .post(`/api/shipments/${id}/deliver`)
        .set(CSRF)
        .field('otp', otp)
        .attach('photo', PNG, { filename: 'p.png', contentType: 'image/png' });

    it('lets a carrier book space for an off-platform customer', async () => {
      const carrier = await register('CARRIER');
      const trip = await postTrip(carrier, 1000);
      const res = await carrier
        .post(`/api/trips/${trip.id}/bookings`)
        .set(CSRF)
        .send(directBody(300))
        .expect(201);
      expect(res.body).toMatchObject({
        status: 'ACCEPTED',
        bookedByCarrier: true,
        shipper: {
          id: null,
          fullName: 'Haji Rafiq Traders',
          phone: '+923012223334',
        },
      });
      expect(res.body.referenceCode).toMatch(/^WL-/);
      // The carrier passes the code and link on to their customer.
      expect(res.body.otpCode).toMatch(/^\d{6}$/);
      expect(res.body.trackingToken).toHaveLength(43);
      expect(res.body.pricing.freightPaisa).toBe(300 * 900);
      const t = await carrier.get(`/api/trips/${trip.id}`).expect(200);
      expect(t.body.bookedKg).toBe(300);

      const list = await carrier
        .get(`/api/trips/${trip.id}/shipments`)
        .expect(200);
      expect(list.body).toHaveLength(1);

      // Capacity, route order and ownership are enforced.
      const over = await carrier
        .post(`/api/trips/${trip.id}/bookings`)
        .set(CSRF)
        .send(directBody(800))
        .expect(409);
      expect(over.body).toMatchObject({
        code: 'CAPACITY_EXCEEDED',
        details: { availableKg: 700 },
      });
      await carrier
        .post(`/api/trips/${trip.id}/bookings`)
        .set(CSRF)
        .send({
          ...directBody(10),
          pickupCityId: city.Karachi,
          dropCityId: city.Multan,
        })
        .expect(400);
      await carrier
        .post(`/api/trips/${trip.id}/bookings`)
        .set(CSRF)
        .send({ ...directBody(10), partyPhone: '12345' })
        .expect(400);
      const other = await register('CARRIER');
      await other
        .post(`/api/trips/${trip.id}/bookings`)
        .set(CSRF)
        .send(directBody(10))
        .expect(403);

      // The booking form prices the load; carriers may quote only their own trips.
      const quoteQuery = {
        tripId: trip.id,
        pickupCityId: city.Multan,
        dropCityId: city.Karachi,
        weightKg: 100,
      };
      const q = await carrier
        .get('/api/pricing/quote')
        .query(quoteQuery)
        .expect(200);
      expect(q.body.freightPaisa).toBe(100 * 900);
      await other.get('/api/pricing/quote').query(quoteQuery).expect(403);
      const shipper = await register('SHIPPER');
      await shipper
        .post(`/api/trips/${trip.id}/bookings`)
        .set(CSRF)
        .send(directBody(10))
        .expect(403);

      // The full delivery flow works for a direct booking too.
      const id = res.body.id as string;
      await carrier.post(`/api/shipments/${id}/pickup`).set(CSRF).expect(200);
      await deliver(carrier, id, res.body.otpCode as string).expect(200);
    });

    it("shows the truck's check-ins to booked shippers and on the tracking link", async () => {
      const carrier = await register('CARRIER');
      const booked = await register('SHIPPER');
      const waiting = await register('SHIPPER');
      const trip = await postTrip(carrier, 2000);
      const a = await booked
        .post('/api/shipments')
        .set(CSRF)
        .send(shipmentBody(trip.id, 100))
        .expect(201);
      await waiting
        .post('/api/shipments')
        .set(CSRF)
        .send(shipmentBody(trip.id, 100))
        .expect(201);
      await carrier
        .post(`/api/shipments/${a.body.id}/accept`)
        .set(CSRF)
        .expect(200);
      await carrier.post(`/api/trips/${trip.id}/start`).set(CSRF).expect(200);
      await carrier
        .post(`/api/trips/${trip.id}/check-ins`)
        .set(CSRF)
        .send({ cityId: city.Lahore, note: 'Leaving Lahore' })
        .expect(201);

      const list = await booked
        .get(`/api/trips/${trip.id}/check-ins`)
        .expect(200);
      expect(list.body[0]).toMatchObject({
        city: { name: 'Lahore' },
        note: 'Leaving Lahore',
      });
      // A shipper whose request was never accepted cannot follow the truck.
      await waiting.get(`/api/trips/${trip.id}/check-ins`).expect(403);

      const view = await booked.get(`/api/shipments/${a.body.id}`).expect(200);
      expect(view.body.lastCheckIn).toMatchObject({ city: { name: 'Lahore' } });
      // Before pickup, the tracking link already shows where the truck is.
      const track = await http
        .get(`/api/tracking/${view.body.trackingToken}`)
        .expect(200);
      expect(track.body.status).toBe('ACCEPTED');
      expect(track.body.checkIns).toHaveLength(1);
      expect(track.body.checkIns[0].city.name).toBe('Lahore');
    });

    it('locks delivery for 30 minutes after 5 wrong codes and alerts the shipper', async () => {
      const { carrier, shipper, id, otp } = await pickedUp();
      const wrong = otp === '000000' ? '111111' : '000000';
      for (let left = 4; left >= 1; left--) {
        const r = await deliver(carrier, id, wrong).expect(422);
        expect(r.body.details.attemptsLeft).toBe(left);
      }
      const fifth = await deliver(carrier, id, wrong).expect(423);
      expect(fifth.body.code).toBe('OTP_LOCKED');
      expect(fifth.body.message).toMatch(/locked until .+ \(30 min\)/);
      const until = new Date(fifth.body.details.lockedUntil as string);
      const mins = (until.getTime() - Date.now()) / 60_000;
      expect(mins).toBeGreaterThan(29);
      expect(mins).toBeLessThanOrEqual(30);
      expect(fifth.body.details.retryAfterSeconds).toBe(30 * 60);

      // Even the right code is refused while locked.
      const still = await deliver(carrier, id, otp).expect(423);
      expect(still.body.details.lockedUntil).toBe(
        fifth.body.details.lockedUntil,
      );

      // Both parties see the lock on the shipment.
      for (const who of [shipper, carrier]) {
        const v = await who.get(`/api/shipments/${id}`).expect(200);
        expect(v.body.deliveryLockedUntil).toBe(fifth.body.details.lockedUntil);
      }

      // The shipper gets exactly one lock alert, on top; the carrier gets none.
      const inbox = await shipper.get('/api/notifications').expect(200);
      const locks = (body: { items: { kind: string }[] }) =>
        body.items.filter((n) => n.kind === 'OTP_LOCKED').length;
      expect(locks(inbox.body)).toBe(1);
      expect(inbox.body.items[0]).toMatchObject({
        kind: 'OTP_LOCKED',
        shipmentId: id,
        read: false,
      });
      expect(inbox.body.items[0].title).toContain('5 wrong delivery codes');
      expect(JSON.stringify(inbox.body)).not.toContain(otp);
      expect(
        locks((await carrier.get('/api/notifications').expect(200)).body),
      ).toBe(0);

      // After 30 minutes the count starts again from 5.
      await prisma.shipment.update({
        where: { id },
        data: { otpLockedUntil: new Date(Date.now() - 1000) },
      });
      const again = await deliver(carrier, id, wrong).expect(422);
      expect(again.body.details.attemptsLeft).toBe(4);
      const afterRetry = await prisma.shipment.findUniqueOrThrow({
        where: { id },
      });
      expect(afterRetry.otpLockedUntil).toBeNull();
      await deliver(carrier, id, otp).expect(200);
    });

    it('a new code from the shipper lifts the lock at once', async () => {
      const { carrier, shipper, id, otp } = await pickedUp();
      const wrong = otp === '000000' ? '111111' : '000000';
      // 4 wrong codes already on record (the deliver route is rate-limited per minute).
      await prisma.shipment.update({
        where: { id },
        data: { otpFailedAttempts: 4 },
      });
      await deliver(carrier, id, wrong).expect(423);
      const fresh = await shipper
        .post(`/api/shipments/${id}/otp/regenerate`)
        .set(CSRF)
        .expect(200);
      const v = await shipper.get(`/api/shipments/${id}`).expect(200);
      expect(v.body.deliveryLockedUntil).toBeNull();
      await deliver(carrier, id, fresh.body.otpCode as string).expect(200);
    });

    it('marks alerts as read, only for their owner', async () => {
      // Alert creation itself is covered above; the deliver route is rate-limited per minute.
      const { shipper, id } = await pickedUp();
      const owner = await prisma.shipment.findUniqueOrThrow({
        where: { id },
        select: { shipperId: true },
      });
      await prisma.notification.create({
        data: {
          userId: owner.shipperId!,
          shipmentId: id,
          kind: 'OTP_LOCKED',
          title: 't',
          body: 'b',
        },
      });
      const inbox = await shipper.get('/api/notifications').expect(200);
      const nid = inbox.body.items[0].id as string;

      const stranger = await register('SHIPPER');
      await stranger
        .post(`/api/notifications/${nid}/read`)
        .set(CSRF)
        .expect(404);
      await http.get('/api/notifications').expect(401);

      const read = await shipper
        .post(`/api/notifications/${nid}/read`)
        .set(CSRF)
        .expect(200);
      expect(read.body.unreadCount).toBe(inbox.body.unreadCount - 1);
      expect(read.body.items[0].read).toBe(true);
      const all = await shipper
        .post('/api/notifications/read-all')
        .set(CSRF)
        .expect(200);
      expect(all.body.unreadCount).toBe(0);
    });
  });

  describe('carrier dues and payments', () => {
    let admin: request.Agent;

    /** A carrier with one delivered 300 kg load (commission 5% of Rs 2,700 = 13,500 paisa). */
    async function carrierWithDues() {
      const carrier = await register('CARRIER');
      const trip = await postTrip(carrier, 1000);
      const res = await carrier
        .post(`/api/trips/${trip.id}/bookings`)
        .set(CSRF)
        .send({
          partyName: 'Dues Test Traders',
          partyPhone: '03012223334',
          pickupCityId: city.Multan,
          dropCityId: city.Karachi,
          weightKg: 300,
          goodsCategory: 'GENERAL',
          goodsDescription: 'Boxes',
          pickupAddress: 'Hall Road',
          dropAddress: 'SITE Area',
          receiverName: 'Bilal',
          receiverPhone: '03211234567',
        })
        .expect(201);
      await prisma.shipment.update({
        where: { id: res.body.id as string },
        data: { status: 'DELIVERED', deliveredAt: new Date() },
      });
      return carrier;
    }

    const pay = (
      carrier: request.Agent,
      amountPaisa: number,
      transactionRef: string,
      file: Buffer = PNG,
    ) =>
      carrier
        .post('/api/payments')
        .set(CSRF)
        .field('amountPaisa', String(amountPaisa))
        .field('method', 'EASYPAISA')
        .field('transactionRef', transactionRef)
        .attach('screenshot', file, {
          filename: 's.png',
          contentType: 'image/png',
        });

    beforeAll(async () => {
      await prisma.user.create({
        data: {
          role: 'ADMIN',
          fullName: 'Dues Admin',
          phone: '+923458888889',
          passwordHash: await bcrypt.hash('admin-pass-1234', 4),
        },
      });
      admin = request.agent(app.getHttpServer());
      await admin
        .post('/api/auth/login')
        .set(CSRF)
        .send({ phone: '03458888889', password: 'admin-pass-1234' })
        .expect(200);
    });

    it('shows a carrier what they owe and takes a payment with a screenshot', async () => {
      const carrier = await carrierWithDues();
      const s = await carrier.get('/api/payments/summary').expect(200);
      expect(s.body).toMatchObject({
        owedPaisa: 13500,
        paidPaisa: 0,
        pendingPaisa: 0,
        balancePaisa: 13500,
        deliveredShipments: 1,
        payments: [],
      });
      expect(s.body.payTo).toHaveProperty('easypaisa');

      const p = await pay(carrier, 13500, 'tid-0001').expect(201);
      expect(p.body).toMatchObject({
        status: 'PENDING',
        amountPaisa: 13500,
        transactionRef: 'TID-0001',
      });
      const after = await carrier.get('/api/payments/summary').expect(200);
      expect(after.body).toMatchObject({
        pendingPaisa: 13500,
        balancePaisa: 13500,
      });
      expect(after.body.payments).toHaveLength(1);

      // The carrier can see their own screenshot; another carrier cannot.
      await carrier.get(`/api/payments/${p.body.id}/screenshot`).expect(200);
      const other = await register('CARRIER');
      await other.get(`/api/payments/${p.body.id}/screenshot`).expect(403);

      // Validation: screenshot required and must be an image, ID reused, shippers refused.
      await carrier
        .post('/api/payments')
        .set(CSRF)
        .field('amountPaisa', '5000')
        .field('method', 'JAZZCASH')
        .field('transactionRef', 'TID-0002')
        .expect(400);
      await pay(carrier, 5000, 'TID-0003', Buffer.from('not an image')).expect(
        400,
      );
      const dup = await pay(carrier, 5000, 'TID-0001').expect(409);
      expect(dup.body.code).toBe('ALREADY_EXISTS');
      const shipper = await register('SHIPPER');
      await shipper.get('/api/payments/summary').expect(403);
    });

    it('lets an admin see dues, verify a payment and reject another', async () => {
      const carrier = await carrierWithDues();
      const good = await pay(carrier, 10000, 'TID-1001').expect(201);
      const bad = await pay(carrier, 3500, 'TID-1002').expect(201);

      const dues = await admin.get('/api/admin/dues').expect(200);
      const row = (
        dues.body.items as {
          owedPaisa: number;
          pendingPaisa: number;
          balancePaisa: number;
        }[]
      ).find((r) => r.pendingPaisa === 13500);
      expect(row).toMatchObject({ owedPaisa: 13500, balancePaisa: 13500 });
      expect(dues.body.totals.owedPaisa).toBeGreaterThanOrEqual(13500);

      const queue = await admin
        .get('/api/admin/payments')
        .query({ status: 'PENDING', q: 'TID-1' })
        .expect(200);
      expect(queue.body.items).toHaveLength(2);
      expect(queue.body.items[0].carrier.fullName).toBe('CARRIER Test');
      await admin
        .get(`/api/admin/payments/${good.body.id}/screenshot`)
        .expect(200)
        .expect('Content-Type', 'image/png');

      await admin
        .post(`/api/admin/payments/${good.body.id}/verify`)
        .set(CSRF)
        .send({})
        .expect(200);
      // A payment is reviewed once.
      await admin
        .post(`/api/admin/payments/${good.body.id}/reject`)
        .set(CSRF)
        .send({ reason: 'Too late' })
        .expect(409);
      await admin
        .post(`/api/admin/payments/${bad.body.id}/reject`)
        .set(CSRF)
        .send({})
        .expect(400);
      const rej = await admin
        .post(`/api/admin/payments/${bad.body.id}/reject`)
        .set(CSRF)
        .send({ reason: 'No such transaction in our Easypaisa account' })
        .expect(200);
      expect(rej.body).toMatchObject({ status: 'REJECTED' });

      const s = await carrier.get('/api/payments/summary').expect(200);
      expect(s.body).toMatchObject({
        owedPaisa: 13500,
        paidPaisa: 10000,
        pendingPaisa: 0,
        balancePaisa: 3500,
      });
      // The carrier is told about both reviews.
      const inbox = await carrier.get('/api/notifications').expect(200);
      expect(
        inbox.body.items.map((n: { kind: string }) => n.kind).sort(),
      ).toEqual(['PAYMENT_REJECTED', 'PAYMENT_VERIFIED']);
      // A rejected transaction ID can be sent again.
      await pay(carrier, 3500, 'TID-1002').expect(201);

      const audit = await admin
        .get('/api/admin/audit')
        .query({ targetType: 'PAYMENT' })
        .expect(200);
      expect(audit.body.items.map((a: { action: string }) => a.action)).toEqual(
        expect.arrayContaining(['PAYMENT_VERIFIED', 'PAYMENT_REJECTED']),
      );
      const ov = await admin.get('/api/admin/overview').expect(200);
      expect(ov.body.attention.pendingPayments).toBeGreaterThanOrEqual(1);
      expect(ov.body.totals.collectedPaisa).toBeGreaterThanOrEqual(10000);

      // Carriers cannot reach the admin routes.
      await carrier.get('/api/admin/dues').expect(403);
    });
  });
});
