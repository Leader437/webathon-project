/**
 * Seed: cities (idempotent upsert); only when SEED_DEMO_DATA=true, demo users
 * and trips; only when ADMIN_PHONE and ADMIN_PASSWORD are set, one admin
 * account. Safe to run repeatedly; never deletes data.
 * Run deliberately with `npx prisma db seed` — it is NOT part of the deploy.
 */
import { PrismaClient, Province, TruckType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

type CitySeed = [
  name: string,
  nameUr: string,
  province: Province,
  lat: number,
  lng: number,
];

const CITIES: CitySeed[] = [
  ['Karachi', 'کراچی', 'SINDH', 24.8607, 67.0011],
  ['Hyderabad', 'حیدرآباد', 'SINDH', 25.396, 68.3578],
  ['Nawabshah', 'نوابشاہ', 'SINDH', 26.2442, 68.41],
  ['Sukkur', 'سکھر', 'SINDH', 27.7052, 68.8574],
  ['Larkana', 'لاڑکانہ', 'SINDH', 27.557, 68.2264],
  ['Rahim Yar Khan', 'رحیم یار خان', 'PUNJAB', 28.4202, 70.2952],
  ['Bahawalpur', 'بہاولپور', 'PUNJAB', 29.3956, 71.6836],
  ['Multan', 'ملتان', 'PUNJAB', 30.1575, 71.5249],
  ['Dera Ghazi Khan', 'ڈیرہ غازی خان', 'PUNJAB', 30.0459, 70.6403],
  ['Sahiwal', 'ساہیوال', 'PUNJAB', 30.6682, 73.1114],
  ['Okara', 'اوکاڑہ', 'PUNJAB', 30.8138, 73.4534],
  ['Faisalabad', 'فیصل آباد', 'PUNJAB', 31.4504, 73.135],
  ['Jhang', 'جھنگ', 'PUNJAB', 31.2681, 72.3181],
  ['Sargodha', 'سرگودھا', 'PUNJAB', 32.0836, 72.6711],
  ['Lahore', 'لاہور', 'PUNJAB', 31.5204, 74.3587],
  ['Gujranwala', 'گوجرانوالہ', 'PUNJAB', 32.1877, 74.1945],
  ['Sialkot', 'سیالکوٹ', 'PUNJAB', 32.4945, 74.5229],
  ['Gujrat', 'گجرات', 'PUNJAB', 32.5731, 74.0789],
  ['Jhelum', 'جہلم', 'PUNJAB', 32.9425, 73.7257],
  ['Rawalpindi', 'راولپنڈی', 'PUNJAB', 33.5651, 73.0169],
  ['Islamabad', 'اسلام آباد', 'ISLAMABAD_CAPITAL_TERRITORY', 33.6844, 73.0479],
  ['Peshawar', 'پشاور', 'KHYBER_PAKHTUNKHWA', 34.0151, 71.5249],
  ['Mardan', 'مردان', 'KHYBER_PAKHTUNKHWA', 34.1986, 72.0404],
  [
    'Dera Ismail Khan',
    'ڈیرہ اسماعیل خان',
    'KHYBER_PAKHTUNKHWA',
    31.8626,
    70.9019,
  ],
  ['Quetta', 'کوئٹہ', 'BALOCHISTAN', 30.1798, 66.975],
  // Added with migration 20261207090000 — keep both lists in step.
  ['Thatta', 'ٹھٹہ', 'SINDH', 24.7461, 67.9235],
  ['Badin', 'بدین', 'SINDH', 24.6559, 68.837],
  ['Mirpur Khas', 'میرپور خاص', 'SINDH', 25.5276, 69.0111],
  ['Tando Adam', 'ٹنڈو آدم', 'SINDH', 25.768, 68.66],
  ['Sanghar', 'سانگھڑ', 'SINDH', 26.0464, 68.9481],
  ['Dadu', 'دادو', 'SINDH', 26.7319, 67.775],
  ['Khairpur', 'خیرپور', 'SINDH', 27.5295, 68.7592],
  ['Shikarpur', 'شکارپور', 'SINDH', 27.9556, 68.6382],
  ['Jacobabad', 'جیکب آباد', 'SINDH', 28.2769, 68.4514],
  ['Ghotki', 'گھوٹکی', 'SINDH', 28.006, 69.315],
  ['Khanpur', 'خانپور', 'PUNJAB', 28.6471, 70.656],
  ['Rajanpur', 'راجن پور', 'PUNJAB', 29.1044, 70.3301],
  ['Bahawalnagar', 'بہاولنگر', 'PUNJAB', 29.9987, 73.2536],
  ['Vehari', 'وہاڑی', 'PUNJAB', 30.0445, 72.3556],
  ['Muzaffargarh', 'مظفر گڑھ', 'PUNJAB', 30.0736, 71.1805],
  ['Khanewal', 'خانیوال', 'PUNJAB', 30.3017, 71.9321],
  ['Pakpattan', 'پاکپتن', 'PUNJAB', 30.3436, 73.387],
  ['Layyah', 'لیہ', 'PUNJAB', 30.9693, 70.9428],
  ['Toba Tek Singh', 'ٹوبہ ٹیک سنگھ', 'PUNJAB', 30.9709, 72.4826],
  ['Kasur', 'قصور', 'PUNJAB', 31.1187, 74.4507],
  ['Bhakkar', 'بھکر', 'PUNJAB', 31.6333, 71.0667],
  ['Sheikhupura', 'شیخوپورہ', 'PUNJAB', 31.7131, 73.9783],
  ['Chiniot', 'چنیوٹ', 'PUNJAB', 31.72, 72.9789],
  ['Hafizabad', 'حافظ آباد', 'PUNJAB', 32.0712, 73.688],
  ['Narowal', 'نارووال', 'PUNJAB', 32.1014, 74.88],
  ['Mianwali', 'میانوالی', 'PUNJAB', 32.5839, 71.537],
  ['Mandi Bahauddin', 'منڈی بہاؤالدین', 'PUNJAB', 32.5861, 73.4917],
  ['Chakwal', 'چکوال', 'PUNJAB', 32.9328, 72.863],
  ['Attock', 'اٹک', 'PUNJAB', 33.766, 72.3609],
  ['Bannu', 'بنوں', 'KHYBER_PAKHTUNKHWA', 32.9889, 70.6056],
  ['Kohat', 'کوہاٹ', 'KHYBER_PAKHTUNKHWA', 33.5869, 71.4429],
  ['Haripur', 'ہری پور', 'KHYBER_PAKHTUNKHWA', 33.9946, 72.9106],
  ['Nowshera', 'نوشہرہ', 'KHYBER_PAKHTUNKHWA', 34.0153, 71.9747],
  ['Swabi', 'صوابی', 'KHYBER_PAKHTUNKHWA', 34.1201, 72.47],
  ['Charsadda', 'چارسدہ', 'KHYBER_PAKHTUNKHWA', 34.1453, 71.7308],
  ['Abbottabad', 'ایبٹ آباد', 'KHYBER_PAKHTUNKHWA', 34.1688, 73.2215],
  ['Mansehra', 'مانسہرہ', 'KHYBER_PAKHTUNKHWA', 34.3302, 73.1968],
  ['Mingora', 'مینگورہ', 'KHYBER_PAKHTUNKHWA', 34.7717, 72.36],
  ['Hub', 'حب', 'BALOCHISTAN', 25.049, 66.882],
  ['Gwadar', 'گوادر', 'BALOCHISTAN', 25.1264, 62.3225],
  ['Turbat', 'تربت', 'BALOCHISTAN', 26.0031, 63.0544],
  ['Khuzdar', 'خضدار', 'BALOCHISTAN', 27.8, 66.6167],
  ['Sibi', 'سبی', 'BALOCHISTAN', 29.543, 67.8773],
  ['Loralai', 'لورالائی', 'BALOCHISTAN', 30.3705, 68.598],
  ['Chaman', 'چمن', 'BALOCHISTAN', 30.921, 66.4597],
  ['Zhob', 'ژوب', 'BALOCHISTAN', 31.3417, 69.4486],
  ['Gilgit', 'گلگت', 'GILGIT_BALTISTAN', 35.9208, 74.308],
  ['Skardu', 'سکردو', 'GILGIT_BALTISTAN', 35.2971, 75.6333],
  ['Mirpur', 'میرپور', 'AZAD_KASHMIR', 33.1478, 73.7517],
  ['Kotli', 'کوٹلی', 'AZAD_KASHMIR', 33.5156, 73.9019],
  ['Muzaffarabad', 'مظفرآباد', 'AZAD_KASHMIR', 34.37, 73.4711],
];

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function karachiDatePlus(days: number): Date {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
  }).format(new Date());
  const d = new Date(`${today}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

async function seedCities() {
  for (const [name, nameUr, province, latitude, longitude] of CITIES) {
    await prisma.city.upsert({
      where: { name },
      update: { nameUr, province, latitude, longitude },
      create: {
        name,
        nameUr,
        slug: slugify(name),
        province,
        latitude,
        longitude,
      },
    });
  }
  console.log(`Seeded ${CITIES.length} cities`);
}

async function seedDemo() {
  const password = process.env.DEMO_PASSWORD ?? 'demo1234';
  const passwordHash = await bcrypt.hash(password, 10);

  const carrier = await prisma.user.upsert({
    where: { phone: '+923001111111' },
    update: {},
    create: {
      role: 'CARRIER',
      fullName: 'Rashid Mehmood',
      phone: '+923001111111',
      passwordHash,
      businessName: 'Mehmood Goods Carriers',
    },
  });
  await prisma.user.upsert({
    where: { phone: '+923002222222' },
    update: {},
    create: {
      role: 'SHIPPER',
      fullName: 'Ayesha Siddiqui',
      phone: '+923002222222',
      passwordHash,
      businessName: 'Siddiqui Textiles',
    },
  });

  const existing = await prisma.trip.count({
    where: { carrierId: carrier.id },
  });
  if (existing > 0) {
    console.log('Demo trips already present — skipped');
    return;
  }

  const byName = async (n: string) =>
    (await prisma.city.findUniqueOrThrow({ where: { name: n } })).id;
  const routes: {
    stops: string[];
    truckType: TruckType;
    reg: string;
    cap: number;
    rate: number;
    days: number;
  }[] = [
    {
      stops: ['Lahore', 'Multan', 'Karachi'],
      truckType: 'SIX_WHEELER',
      reg: 'LES-1234',
      cap: 6000,
      rate: 900,
      days: 2,
    },
    {
      stops: ['Karachi', 'Multan', 'Lahore'],
      truckType: 'TEN_WHEELER',
      reg: 'KHI-5678',
      cap: 12000,
      rate: 850,
      days: 3,
    },
  ];
  for (const r of routes) {
    const cityIds = await Promise.all(r.stops.map(byName));
    await prisma.trip.create({
      data: {
        carrierId: carrier.id,
        truckType: r.truckType,
        truckRegNo: r.reg,
        capacityKg: r.cap,
        ratePerKgPaisa: r.rate,
        departureDate: karachiDatePlus(r.days),
        driverName: 'Akbar Ali',
        driverPhone: '+923003333333',
        notes: 'Return trip — covered truck',
        stops: { create: cityIds.map((cityId, seq) => ({ cityId, seq })) },
      },
    });
  }
  console.log('Seeded demo users and 2 demo trips');
}

/**
 * Creates the admin-panel account from ADMIN_PHONE / ADMIN_PASSWORD (and
 * optional ADMIN_NAME). Registration can never create an ADMIN, so this is
 * the only way in. Never overwrites an existing account: if the phone is
 * already registered as a shipper/carrier it stops with an error.
 */
async function seedAdmin() {
  const rawPhone = process.env.ADMIN_PHONE;
  const password = process.env.ADMIN_PASSWORD;
  if (!rawPhone || !password) return;
  const phone = rawPhone.replace(/[\s-]/g, '').replace(/^0/, '+92');
  if (!/^\+923\d{9}$/.test(phone))
    throw new Error('ADMIN_PHONE must look like 03XXXXXXXXX or +923XXXXXXXXX');
  if (!/^(?=.*[A-Za-z])(?=.*\d).{12,72}$/.test(password))
    throw new Error(
      'ADMIN_PASSWORD must be 12–72 characters with at least one letter and one digit',
    );
  const existing = await prisma.user.findUnique({
    where: { phone },
    select: { role: true },
  });
  if (existing) {
    if (existing.role !== 'ADMIN')
      throw new Error(
        `${phone} is already registered as a ${existing.role}; choose another ADMIN_PHONE`,
      );
    console.log('Admin account already present — unchanged');
    return;
  }
  await prisma.user.create({
    data: {
      role: 'ADMIN',
      fullName: process.env.ADMIN_NAME?.trim() || 'WapsiLoad Admin',
      phone,
      passwordHash: await bcrypt.hash(password, 12),
    },
  });
  console.log(`Created admin account ${phone}`);
}

async function main() {
  await seedCities();
  if (process.env.SEED_DEMO_DATA === 'true') await seedDemo();
  await seedAdmin();
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
