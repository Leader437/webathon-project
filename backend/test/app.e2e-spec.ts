import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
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
      'TRUNCATE delivery_proofs, shipment_events, trip_check_ins, shipments, trip_stops, trips, users, cities RESTART IDENTITY CASCADE',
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

    it('locks delivery after 5 wrong OTPs', async () => {
      const carrier = await register('CARRIER');
      const shipper = await register('SHIPPER');
      const trip = await postTrip(carrier);
      const id = (
        await shipper
          .post('/api/shipments')
          .set(CSRF)
          .send(shipmentBody(trip.id, 100))
      ).body.id as string;
      await carrier.post(`/api/shipments/${id}/accept`).set(CSRF).expect(200);
      await carrier.post(`/api/shipments/${id}/pickup`).set(CSRF).expect(200);
      const otp = (await shipper.get(`/api/shipments/${id}`)).body
        .otpCode as string;
      const bad = otp === '000000' ? '111111' : '000000';
      const attempt = (code: string) =>
        carrier
          .post(`/api/shipments/${id}/deliver`)
          .set(CSRF)
          .field('otp', code)
          .attach('photo', PNG, {
            filename: 'p.png',
            contentType: 'image/png',
          });
      for (let i = 4; i >= 0; i--) {
        const r = await attempt(bad);
        expect(r.status).toBe(422);
        expect(r.body.details.attemptsLeft).toBe(i);
      }
      expect((await attempt(otp)).status).toBe(423);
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
});
