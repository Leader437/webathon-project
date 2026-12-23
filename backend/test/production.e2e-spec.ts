import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import {
  addDays,
  fromDateString,
  todayKarachi,
} from '../src/common/utils/dates';
import { MAX_LOGIN_FAILURES } from '../src/modules/auth/login-lock';
import { HousekeepingService } from '../src/modules/housekeeping/housekeeping.service';
import { PrismaService } from '../src/prisma/prisma.service';

const CSRF = { 'X-Requested-With': 'wapsiload' };
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

type Agent = request.Agent;
interface Member {
  agent: Agent;
  id: string;
  phone: string;
}
interface Alert {
  kind: string;
  title: string;
  body: string;
  link: string | null;
  shipmentId: string | null;
}

describe('Production features (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: Agent;
  const city: Record<string, number> = {};
  let seq = 2000000;

  async function join(
    role: 'SHIPPER' | 'CARRIER',
    fullName = `${role} Person`,
  ): Promise<Member> {
    const phone = `0301${seq++}`;
    const agent = request.agent(app.getHttpServer());
    const res = await agent
      .post('/api/auth/register')
      .set(CSRF)
      .send({ fullName, phone, password: 'pass1234', role })
      .expect(201);
    return { agent, phone, id: (res.body as { user: { id: string } }).user.id };
  }

  const post = (a: Agent, path: string, body: object = {}) =>
    a.post(`/api${path}`).set(CSRF).send(body);

  async function trip(carrier: Member, over: object = {}): Promise<string> {
    const res = await post(carrier.agent, '/trips', {
      truckType: 'MAZDA',
      truckRegNo: 'LES-1234',
      capacityKg: 1000,
      stopCityIds: [city.Lahore, city.Multan, city.Karachi],
      departureDate: addDays(todayKarachi(), 1),
      ratePerKgPaisa: 900,
      ...over,
    }).expect(201);
    return (res.body as { id: string }).id;
  }

  const load = (weightKg = 300) => ({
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

  async function book(shipper: Member, tripId: string, kg = 300) {
    const res = await post(shipper.agent, '/shipments', {
      tripId,
      ...load(kg),
    }).expect(201);
    return (res.body as { id: string }).id;
  }

  async function alerts(m: Member): Promise<Alert[]> {
    const res = await m.agent.get('/api/notifications').expect(200);
    return (res.body as { items: Alert[] }).items;
  }
  const kinds = async (m: Member) => (await alerts(m)).map((n) => n.kind);

  /** Moves a trip's date into the past, which the API itself refuses to do. */
  const backdate = (id: string, days: number) =>
    prisma.trip.update({
      where: { id },
      data: { departureDate: fromDateString(addDays(todayKarachi(), -days)) },
    });

  /** A full delivery through the API: request → accept → pick up → deliver. */
  async function delivered() {
    const carrier = await join('CARRIER', 'Kamran Driver');
    const shipper = await join('SHIPPER', 'Sana Sender');
    const tripId = await trip(carrier);
    const id = await book(shipper, tripId);
    await post(carrier.agent, `/shipments/${id}/accept`).expect(200);
    await post(carrier.agent, `/shipments/${id}/pickup`).expect(200);
    const { otpCode } = (
      await shipper.agent.get(`/api/shipments/${id}`).expect(200)
    ).body as { otpCode: string };
    await carrier.agent
      .post(`/api/shipments/${id}/deliver`)
      .set(CSRF)
      .field('otp', otpCode)
      .attach('photo', PNG, { filename: 'p.png', contentType: 'image/png' })
      .expect(200);
    return { carrier, shipper, tripId, id };
  }

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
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
    await prisma.user.create({
      data: {
        role: 'ADMIN',
        fullName: 'Support Admin',
        phone: '+923459999999',
        passwordHash: await bcrypt.hash('admin-pass-1234', 4),
      },
    });
    admin = request.agent(app.getHttpServer());
    await post(admin, '/auth/login', {
      phone: '03459999999',
      password: 'admin-pass-1234',
    }).expect(200);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('lifecycle alerts', () => {
    it('tells the other side at every step, with a link', async () => {
      const { carrier, shipper, id } = await delivered();
      const c = await alerts(carrier);
      expect(c.map((n) => n.kind)).toEqual(['BOOKING_REQUESTED']);
      expect(c[0]).toMatchObject({
        shipmentId: id,
        link: `/app/shipments/${id}`,
      });
      expect((await kinds(shipper)).sort()).toEqual([
        'BOOKING_ACCEPTED',
        'SHIPMENT_DELIVERED',
        'SHIPMENT_PICKED_UP',
      ]);
    });

    it('never puts the delivery code in an alert', async () => {
      const carrier = await join('CARRIER');
      const shipper = await join('SHIPPER');
      const id = await book(shipper, await trip(carrier));
      await post(carrier.agent, `/shipments/${id}/accept`).expect(200);
      const { otpCode } = await prisma.shipment.findUniqueOrThrow({
        where: { id },
        select: { otpCode: true },
      });
      expect(otpCode).toMatch(/^\d{6}$/);
      expect(JSON.stringify(await alerts(shipper))).not.toContain(otpCode);
    });

    it('reports a rejection, a withdrawal and a cancelled trip', async () => {
      const carrier = await join('CARRIER');
      const [a, b, c] = [
        await join('SHIPPER'),
        await join('SHIPPER'),
        await join('SHIPPER'),
      ];
      const tripId = await trip(carrier);
      const first = await book(a, tripId);
      const second = await book(b, tripId);
      await book(c, tripId);
      await post(carrier.agent, `/shipments/${first}/reject`, {
        reason: 'Truck is for food only',
      }).expect(200);
      await post(b.agent, `/shipments/${second}/cancel`).expect(200);
      await post(carrier.agent, `/trips/${tripId}/cancel`, {
        reason: 'Engine trouble',
      }).expect(200);

      const rejected = await alerts(a);
      expect(rejected[0].kind).toBe('BOOKING_REJECTED');
      expect(rejected[0].body).toContain('food only');
      expect(await kinds(b)).toEqual([]);
      expect(await kinds(carrier)).toContain('BOOKING_CANCELLED');
      const cancelled = await alerts(c);
      expect(cancelled[0].kind).toBe('BOOKING_CANCELLED');
      expect(cancelled[0].body).toContain('Engine trouble');
    });

    it('tells everyone on board about a check-in', async () => {
      const carrier = await join('CARRIER');
      const shipper = await join('SHIPPER');
      const tripId = await trip(carrier);
      const id = await book(shipper, tripId);
      await post(carrier.agent, `/shipments/${id}/accept`).expect(200);
      await post(carrier.agent, `/trips/${tripId}/start`).expect(200);
      await post(carrier.agent, `/shipments/${id}/pickup`).expect(200);
      await post(carrier.agent, `/trips/${tripId}/check-ins`, {
        cityId: city.Multan,
      }).expect(201);
      const n = (await alerts(shipper)).find(
        (x) => x.kind === 'SHIPMENT_CHECK_IN',
      );
      expect(n?.title).toContain('Multan');
    });
  });

  describe('carrier cancels one booking', () => {
    it('needs a reason, frees the space and tells the shipper', async () => {
      const carrier = await join('CARRIER');
      const other = await join('CARRIER');
      const shipper = await join('SHIPPER');
      const tripId = await trip(carrier);
      const id = await book(shipper, tripId, 400);
      await post(carrier.agent, `/shipments/${id}/cancel`, {
        reason: 'Too early',
      }).expect(409); // still a request: reject it
      await post(carrier.agent, `/shipments/${id}/accept`).expect(200);
      await post(carrier.agent, `/shipments/${id}/cancel`).expect(400);
      await post(other.agent, `/shipments/${id}/cancel`, {
        reason: 'Not mine',
      }).expect(403);
      const res = await post(carrier.agent, `/shipments/${id}/cancel`, {
        reason: 'Overloaded at weigh station',
      }).expect(200);
      expect(res.body).toMatchObject({ status: 'CANCELLED' });
      const t = await carrier.agent.get(`/api/trips/${tripId}`).expect(200);
      expect(t.body).toMatchObject({ status: 'OPEN', bookedKg: 0 });
      const [n] = await alerts(shipper);
      expect(n.kind).toBe('BOOKING_CANCELLED');
      expect(n.body).toContain('weigh station');
    });

    it('can undo a direct booking, but not after pickup', async () => {
      const carrier = await join('CARRIER');
      const tripId = await trip(carrier);
      const direct = async () =>
        (
          await post(carrier.agent, `/trips/${tripId}/bookings`, {
            partyName: 'Phone Customer',
            partyPhone: '03012223334',
            ...load(200),
          }).expect(201)
        ).body as { id: string };
      const a = await direct();
      await post(carrier.agent, `/shipments/${a.id}/cancel`, {
        reason: 'Customer changed plans',
      }).expect(200);
      const b = await direct();
      await post(carrier.agent, `/shipments/${b.id}/pickup`).expect(200);
      await post(carrier.agent, `/shipments/${b.id}/cancel`, {
        reason: 'Too late',
      }).expect(409);
    });
  });

  describe('freight received', () => {
    it('is the carrier’s to set and undo, and both sides see it', async () => {
      const { carrier, shipper, id } = await delivered();
      await post(shipper.agent, `/shipments/${id}/freight-received`, {
        received: true,
      }).expect(403);
      const on = await post(
        carrier.agent,
        `/shipments/${id}/freight-received`,
        {
          received: true,
        },
      ).expect(200);
      expect((on.body as { freightPaidAt: string }).freightPaidAt).toBeTruthy();
      // Again: no change and no second alert.
      await post(carrier.agent, `/shipments/${id}/freight-received`, {
        received: true,
      }).expect(200);
      expect(
        (await kinds(shipper)).filter((k) => k === 'FREIGHT_RECEIVED'),
      ).toHaveLength(1);
      const seen = await shipper.agent.get(`/api/shipments/${id}`).expect(200);
      expect(
        (seen.body as { freightPaidAt: string }).freightPaidAt,
      ).toBeTruthy();
      const off = await post(
        carrier.agent,
        `/shipments/${id}/freight-received`,
        { received: false },
      ).expect(200);
      expect((off.body as { freightPaidAt: null }).freightPaidAt).toBeNull();
    });

    it('is refused on a request that was never accepted', async () => {
      const carrier = await join('CARRIER');
      const id = await book(await join('SHIPPER'), await trip(carrier));
      await post(carrier.agent, `/shipments/${id}/freight-received`, {
        received: true,
      }).expect(409);
    });
  });

  describe('reviews', () => {
    it('one per side after delivery, shown on the profile and on trips', async () => {
      const { carrier, shipper, id } = await delivered();
      const before = await shipper.agent
        .get(`/api/shipments/${id}`)
        .expect(200);
      expect(before.body).toMatchObject({ canReview: true, myReview: null });
      await post(shipper.agent, `/shipments/${id}/review`, {
        rating: 6,
      }).expect(400);
      await post(shipper.agent, `/shipments/${id}/review`, {
        rating: 4,
        comment: 'On time and careful',
      }).expect(201);
      await post(shipper.agent, `/shipments/${id}/review`, {
        rating: 1,
      }).expect(409);
      await post(carrier.agent, `/shipments/${id}/review`, {
        rating: 5,
      }).expect(201);
      const after = await shipper.agent.get(`/api/shipments/${id}`).expect(200);
      expect(after.body).toMatchObject({
        canReview: false,
        myReview: { rating: 4, comment: 'On time and careful' },
        carrier: { ratingAvg: 4, ratingCount: 1 },
      });

      const profile = await shipper.agent
        .get(`/api/users/${carrier.id}/profile`)
        .expect(200);
      expect(profile.body).toMatchObject({
        ratingAvg: 4,
        ratingCount: 1,
        verified: false,
        reviews: [
          { rating: 4, comment: 'On time and careful', author: 'Sana Sender' },
        ],
      });
      expect(JSON.stringify(profile.body)).not.toContain('+923');
      const t = await shipper.agent
        .get(`/api/trips/${await trip(carrier)}`)
        .expect(200);
      expect(t.body).toMatchObject({
        carrier: { ratingAvg: 4, ratingCount: 1 },
      });
      expect(await kinds(carrier)).toContain('REVIEW_RECEIVED');
    });

    it('refuses strangers and undelivered loads', async () => {
      const { id } = await delivered();
      const stranger = await join('SHIPPER');
      await post(stranger.agent, `/shipments/${id}/review`, {
        rating: 1,
      }).expect(403);
      const carrier = await join('CARRIER');
      const shipper = await join('SHIPPER');
      const open = await book(shipper, await trip(carrier));
      await post(shipper.agent, `/shipments/${open}/review`, {
        rating: 5,
      }).expect(409);
    });
  });

  describe('route alerts and demand', () => {
    const alertBody = (over: object = {}) => ({
      originCityId: city.Multan,
      destinationCityId: city.Karachi,
      weightKg: 500,
      dateFrom: todayKarachi(),
      dateTo: addDays(todayKarachi(), 5),
      ...over,
    });

    it('tells a waiting shipper when a matching truck is posted', async () => {
      const carrier = await join('CARRIER');
      const waiting = await join('SHIPPER');
      const wrongWay = await join('SHIPPER');
      const tooHeavy = await join('SHIPPER');
      const tooLate = await join('SHIPPER');
      await post(waiting.agent, '/route-alerts', alertBody()).expect(201);
      await post(
        wrongWay.agent,
        '/route-alerts',
        alertBody({
          originCityId: city.Karachi,
          destinationCityId: city.Multan,
        }),
      ).expect(201);
      await post(
        tooHeavy.agent,
        '/route-alerts',
        alertBody({ weightKg: 5000 }),
      ).expect(201);
      await post(
        tooLate.agent,
        '/route-alerts',
        alertBody({
          dateFrom: addDays(todayKarachi(), 3),
          dateTo: addDays(todayKarachi(), 4),
        }),
      ).expect(201);
      await trip(carrier);

      const [n] = await alerts(waiting);
      expect(n.kind).toBe('ROUTE_MATCH');
      // The link opens the search page with these parameters; the page turns
      // them into this API call, which must really find the truck.
      const link = new URL(n.link!, 'http://x');
      expect(link.pathname).toBe('/app/search');
      const found = await waiting.agent
        .get('/api/search/trips')
        .query({
          originCityId: link.searchParams.get('from'),
          destinationCityId: link.searchParams.get('to'),
          date: link.searchParams.get('date'),
          weightKg: link.searchParams.get('kg'),
        })
        .expect(200);
      expect((found.body as unknown[]).length).toBeGreaterThan(0);
      for (const m of [wrongWay, tooHeavy, tooLate])
        expect(await kinds(m)).toEqual([]);
      const mine = await waiting.agent.get('/api/route-alerts').expect(200);
      expect(mine.body).toMatchObject([{ matchCount: 1 }]);
    });

    it('replaces the same route, validates dates, and only the owner deletes', async () => {
      const a = await join('SHIPPER');
      const b = await join('SHIPPER');
      await post(a.agent, '/route-alerts', alertBody()).expect(201);
      const res = await post(
        a.agent,
        '/route-alerts',
        alertBody({ weightKg: 700 }),
      ).expect(201);
      const list = await a.agent.get('/api/route-alerts').expect(200);
      expect(list.body).toMatchObject([{ weightKg: 700 }]);
      await post(
        a.agent,
        '/route-alerts',
        alertBody({ dateTo: addDays(todayKarachi(), -1) }),
      ).expect(400);
      await post(
        a.agent,
        '/route-alerts',
        alertBody({ destinationCityId: city.Multan }),
      ).expect(400);
      const { id } = res.body as { id: string };
      await b.agent.delete(`/api/route-alerts/${id}`).set(CSRF).expect(404);
      await a.agent.delete(`/api/route-alerts/${id}`).set(CSRF).expect(204);
    });

    it('shows carriers totals per route without names', async () => {
      const shipper = await join('SHIPPER', 'Secret Shipper');
      const carrier = await join('CARRIER');
      await post(
        shipper.agent,
        '/route-alerts',
        alertBody({
          originCityId: city.Karachi,
          destinationCityId: city.Lahore,
          weightKg: 900,
        }),
      ).expect(201);
      const res = await carrier.agent
        .get('/api/route-alerts/demand')
        .expect(200);
      const row = (
        res.body as {
          origin: { name: string };
          destination: { name: string };
          weightKg: number;
          shippers: number;
        }[]
      ).find(
        (r) => r.origin.name === 'Karachi' && r.destination.name === 'Lahore',
      );
      expect(row).toMatchObject({ weightKg: 900, shippers: 1 });
      expect(JSON.stringify(res.body)).not.toContain('Secret');
      await shipper.agent.get('/api/route-alerts/demand').expect(403);
    });
  });

  describe('carrier verification', () => {
    const send = (m: Member, cnic = PNG, vehicle = PNG) =>
      m.agent
        .post('/api/verification')
        .set(CSRF)
        .attach('cnic', cnic, { filename: 'c.png', contentType: 'image/png' })
        .attach('vehicle', vehicle, {
          filename: 'v.png',
          contentType: 'image/png',
        });
    const queue = async (m: Member) => {
      const res = await admin
        .get('/api/admin/verifications')
        .query({ status: 'PENDING', q: m.phone })
        .expect(200);
      return (res.body as { items: { id: string }[] }).items;
    };

    it('approval gives the badge and locks the name', async () => {
      const carrier = await join('CARRIER');
      await send(carrier, Buffer.from('not an image')).expect(400);
      const sent = await send(carrier).expect(201);
      expect(sent.body).toMatchObject({
        verifiedAt: null,
        latest: { status: 'PENDING' },
      });
      await send(carrier).expect(409);

      const [row] = await queue(carrier);
      const path = `/api/admin/verifications/${row.id}`;
      await carrier.agent.get(`${path}/papers/cnic`).expect(403);
      const img = await admin.get(`${path}/papers/cnic`).expect(200);
      expect(img.headers['content-type']).toBe('image/png');
      expect(img.headers['cache-control']).toBe('private, no-store');
      await admin.get(`${path}/papers/other`).expect(400);
      await admin.post(`${path}/approve`).set(CSRF).expect(200);
      await admin.post(`${path}/approve`).set(CSRF).expect(409);

      const t = await carrier.agent
        .get(`/api/trips/${await trip(carrier)}`)
        .expect(200);
      expect(t.body).toMatchObject({ carrier: { verified: true } });
      await carrier.agent
        .patch('/api/users/me')
        .set(CSRF)
        .send({ fullName: 'Somebody Else' })
        .expect(400);
      await carrier.agent
        .patch('/api/users/me')
        .set(CSRF)
        .send({ businessName: 'New Goods Co' })
        .expect(200);
      expect(await kinds(carrier)).toEqual(['VERIFICATION_APPROVED']);
    });

    it('rejection explains why, erases the photos and allows another try', async () => {
      const carrier = await join('CARRIER');
      await send(carrier).expect(201);
      const [row] = await queue(carrier);
      const path = `/api/admin/verifications/${row.id}`;
      await admin.post(`${path}/reject`).set(CSRF).send({}).expect(400);
      await admin
        .post(`${path}/reject`)
        .set(CSRF)
        .send({ reason: 'CNIC photo is blurred' })
        .expect(200);
      await admin.get(`${path}/papers/cnic`).expect(404);
      const stored = await prisma.carrierVerification.findUniqueOrThrow({
        where: { id: row.id },
      });
      expect([stored.cnicPhoto, stored.vehiclePhoto]).toEqual([null, null]);
      const status = await carrier.agent.get('/api/verification').expect(200);
      expect(status.body).toMatchObject({
        verifiedAt: null,
        latest: { status: 'REJECTED', reviewNote: 'CNIC photo is blurred' },
      });
      await send(carrier).expect(201);
    });
  });

  describe('support', () => {
    it('takes a report on your own shipment and delivers one reply', async () => {
      const { shipper, id } = await delivered();
      const stranger = await join('SHIPPER');
      const report = {
        category: 'DAMAGED_OR_LOST',
        message: 'Two boxes arrived open and wet.',
        shipmentId: id,
      };
      await post(stranger.agent, '/support/tickets', report).expect(403);
      await post(shipper.agent, '/support/tickets', {
        ...report,
        message: 'short',
      }).expect(400);
      const t = await post(shipper.agent, '/support/tickets', report).expect(
        201,
      );
      const { id: ticketId } = t.body as { id: string };
      const list = await admin
        .get('/api/admin/tickets')
        .query({ status: 'OPEN' })
        .expect(200);
      expect(
        (list.body as { items: { id: string }[] }).items.map((x) => x.id),
      ).toContain(ticketId);
      const resolve = (reply: string) =>
        post(admin, `/admin/tickets/${ticketId}/resolve`, { reply });
      await resolve('We called the carrier. They will pay Rs 2,000.').expect(
        200,
      );
      await resolve('Again').expect(409);
      const mine = await shipper.agent.get('/api/support/tickets').expect(200);
      expect(mine.body).toMatchObject([
        { status: 'RESOLVED', shipment: { id } },
      ]);
      expect(await kinds(shipper)).toContain('TICKET_ANSWERED');
      await shipper.agent.get('/api/admin/tickets').expect(403);
    });
  });

  describe('password recovery', () => {
    const anon = () => request(app.getHttpServer());
    const forgot = (phone: string) =>
      anon().post('/api/auth/forgot-password').set(CSRF).send({ phone });
    const reset = (token: string, password: string) =>
      anon()
        .post('/api/auth/reset-password')
        .set(CSRF)
        .send({ token, password });
    const waiting = async (phone: string) =>
      (
        (
          await admin
            .get('/api/admin/password-resets')
            .query({ q: phone })
            .expect(200)
        ).body as { items: { id: string }[] }
      ).items;

    it('a one-time link sets a new password and signs out old sessions', async () => {
      const user = await join('SHIPPER');
      await forgot(user.phone).expect(204);
      await forgot(user.phone).expect(204); // asking twice queues once
      const rows = await waiting(user.phone);
      expect(rows).toHaveLength(1);
      const issued = await post(
        admin,
        `/admin/password-resets/${rows[0].id}/issue`,
      ).expect(200);
      const { link } = issued.body as { link: string };
      const token = new URL(link).hash.slice(1);
      expect(token.length).toBeGreaterThan(40);
      expect(link).toMatch(/\/reset-password#/);
      // Only the hash is stored, and the list never shows the link again.
      const row = await prisma.passwordReset.findUniqueOrThrow({
        where: { id: rows[0].id },
      });
      expect(JSON.stringify(row)).not.toContain(token);

      // JWT times have one-second resolution: step past the old session's second.
      await new Promise((r) => setTimeout(r, 1100));
      await reset(token, 'short').expect(400);
      await reset(token, 'newpass5678').expect(204);
      await reset(token, 'another5678').expect(400);
      await user.agent.get('/api/auth/me').expect(401);
      const login = (password: string) =>
        anon()
          .post('/api/auth/login')
          .set(CSRF)
          .send({ phone: user.phone, password });
      await login('pass1234').expect(401);
      await login('newpass5678').expect(200);
    });

    it('answers the same for unknown numbers and queues nothing for them or admins', async () => {
      await forgot('03339999999').expect(204);
      await forgot('03459999999').expect(204);
      expect(await waiting('03339999999')).toEqual([]);
      expect(await waiting('03459999999')).toEqual([]);
      await reset('x'.repeat(43), 'newpass5678').expect(400);
    });

    it('refuses an expired link', async () => {
      const user = await join('CARRIER');
      await forgot(user.phone).expect(204);
      const [row] = await waiting(user.phone);
      const issued = await post(
        admin,
        `/admin/password-resets/${row.id}/issue`,
      ).expect(200);
      await prisma.passwordReset.update({
        where: { id: row.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      const token = new URL((issued.body as { link: string }).link).hash.slice(
        1,
      );
      await reset(token, 'newpass5678').expect(400);
    });

    it('locks one number after repeated wrong passwords; a reset lifts it', async () => {
      const user = await join('SHIPPER');
      const login = (password: string) =>
        anon()
          .post('/api/auth/login')
          .set(CSRF)
          .send({ phone: user.phone, password });
      for (let i = 0; i < MAX_LOGIN_FAILURES; i++)
        await login('wrong-pass-1').expect(401);
      const locked = await login('pass1234').expect(429);
      expect(locked.body).toMatchObject({ code: 'TOO_MANY_REQUESTS' });
      await forgot(user.phone).expect(204);
      const [row] = await waiting(user.phone);
      const issued = await post(
        admin,
        `/admin/password-resets/${row.id}/issue`,
      ).expect(200);
      const token = new URL((issued.body as { link: string }).link).hash.slice(
        1,
      );
      await reset(token, 'newpass5678').expect(204);
      await login('newpass5678').expect(200);
    });
  });

  describe('housekeeping', () => {
    it('expires dead requests, closes empty trips, reminds once', async () => {
      const job = app.get(HousekeepingService);
      const carrier = await join('CARRIER');
      const busy = await join('CARRIER');
      const shipper = await join('SHIPPER');
      const customer = await join('SHIPPER');
      const stale = await trip(carrier);
      const request1 = await book(shipper, stale);
      const booked = await trip(busy);
      const accepted = await book(customer, booked);
      await post(busy.agent, `/shipments/${accepted}/accept`).expect(200);
      const future = await trip(carrier);
      const futureRequest = await book(customer, future);
      await backdate(stale, 5);
      await backdate(booked, 5);

      expect(await job.run()).toEqual({
        expiredRequests: 1,
        closedTrips: 1,
        remindedTrips: 1,
      });
      expect(await job.run()).toEqual({
        expiredRequests: 0,
        closedTrips: 0,
        remindedTrips: 0,
      });

      const status = async (m: Member, path: string) =>
        (
          (await m.agent.get(`/api${path}`).expect(200)).body as {
            status: string;
          }
        ).status;
      expect(await status(shipper, `/shipments/${request1}`)).toBe('EXPIRED');
      expect(await status(carrier, `/trips/${stale}`)).toBe('CANCELLED');
      expect(await status(busy, `/trips/${booked}`)).toBe('OPEN');
      expect(await status(customer, `/shipments/${accepted}`)).toBe('ACCEPTED');
      expect(await status(customer, `/shipments/${futureRequest}`)).toBe(
        'REQUESTED',
      );
      expect(await kinds(shipper)).toEqual(['BOOKING_EXPIRED']);
      expect(await kinds(carrier)).toContain('TRIP_CLOSED');
      expect(await kinds(busy)).toContain('TRIP_OVERDUE');
    });
  });

  describe('admin overview', () => {
    it('counts the new queues', async () => {
      const res = await admin.get('/api/admin/overview').expect(200);
      expect((res.body as { attention: object }).attention).toEqual(
        expect.objectContaining({
          pendingVerifications: expect.any(Number) as number,
          openTickets: expect.any(Number) as number,
          passwordResets: expect.any(Number) as number,
        }),
      );
    });
  });
});
