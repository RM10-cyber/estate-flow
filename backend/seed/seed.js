/*
 * Seeds demo data in the database from MONGO_URI (or MONGO_DB_NAME if set).
 *   npm run seed            WARNING: wipes users, properties, inquiries and viewings first
 *   npm run seed:demo       keeps existing data; adds the demo accounts, listings, viewings
 *                           and inquiries if the demo admin does not exist yet (old demo addresses are renamed)
 * Demo logins (password Password123!): see USERS below. Seeding never sends an email.
 */
const mongoose = require('mongoose');
const User = require('../models/User');
const Property = require('../models/Property');
const Inquiry = require('../models/Inquiry');
const Viewing = require('../models/Viewing');
const { dateOnly, slotStart } = require('../utils/slots');

const PASSWORD = 'Password123!';

// Real inboxes so the demo emails can be received. LEGACY = the addresses used before, renamed in place by seed:demo.
const USERS = [
  { key: 'admin', name: 'Amina Odhiambo', email: 'roy.mvuemba.m@gmail.com', role: 'admin', phone: '+254 700 100 001' },
  { key: 'agent', name: 'Brian Kamau', email: 'xtremenoob2pro@gmail.com', role: 'agent', phone: '+254 711 200 002' },
  { key: 'agent2', name: 'Grace Wanjiru', email: 'roymvuemba10+agent2@gmail.com', role: 'agent', phone: '+254 722 300 003' },
  { key: 'user', name: 'David Mwangi', email: 'rayshfordz@gmail.com', role: 'user', phone: '+254 733 400 004' },
  { key: 'user2', name: 'Faith Achieng', email: 'roymvuemba10+user2@gmail.com', role: 'user', phone: '+254 744 500 005' },
];
const LEGACY_EMAILS = {
  admin: 'admin@estateflow.com',
  agent: 'agent@estateflow.com',
  agent2: 'agent2@estateflow.com',
  user: 'user@estateflow.com',
  user2: 'user2@estateflow.com',
};

// Images are served by the frontend from frontend/public/images/properties/property-01..16.jpg;
// listing i gets 3 consecutive photos from that pool.
const PHOTO_COUNT = 16;
const img = (i) => [0, 1, 2].map((k) => `/images/properties/property-${String(((i * 3 + k) % PHOTO_COUNT) + 1).padStart(2, '0')}.jpg`);

const PROPERTIES = [
  { agent: 'agent', slug: 'kilimani-apartment', title: 'Modern 3-Bedroom Apartment in Kilimani', type: 'apartment', status: 'for-sale', city: 'Nairobi', address: 'Argwings Kodhek Road, Kilimani', price: 18500000, bedrooms: 3, bathrooms: 2, area: 145, featured: true, amenities: ['Swimming pool', 'Gym', 'Backup generator', 'Lift', '24h security', 'Parking'], description: 'A bright, open-plan apartment on the 7th floor with a wraparound balcony and views over the city. Master en-suite, fitted kitchen with granite tops and a dedicated laundry area. Walking distance to Yaya Centre.' },
  { agent: 'agent', slug: 'karen-villa', title: 'Five-Bedroom Villa with Garden in Karen', type: 'villa', status: 'for-sale', city: 'Nairobi', address: 'Miotoni Road, Karen', price: 95000000, bedrooms: 5, bathrooms: 5, area: 620, featured: true, amenities: ['Half-acre garden', 'Borehole', 'Staff quarters', 'Solar water heating', 'Electric fence', 'Fireplace'], description: 'An elegant family villa on half an acre of mature, landscaped garden. Double-volume living room with fireplace, a study, a cinema room and a separate two-bedroom staff quarter. Quiet, leafy neighbourhood.' },
  { agent: 'agent2', slug: 'westlands-studio', title: 'Furnished Studio in Westlands', type: 'apartment', status: 'for-rent', city: 'Nairobi', address: 'Woodvale Grove, Westlands', price: 65000, bedrooms: 0, bathrooms: 1, area: 38, featured: false, amenities: ['Fully furnished', 'Fibre internet', 'Rooftop terrace', 'Gym', 'Lift'], description: 'A smart, fully furnished studio ideal for young professionals. Rooftop lounge, high-speed internet included and steps away from Westlands restaurants and offices. Monthly rent.' },
  { agent: 'agent2', slug: 'runda-townhouse', title: 'Four-Bedroom Townhouse in Runda', type: 'house', status: 'for-sale', city: 'Nairobi', address: 'Runda Grove, Runda', price: 62000000, bedrooms: 4, bathrooms: 4, area: 380, featured: false, amenities: ['Gated community', 'Clubhouse', 'Children\'s play area', 'DSQ', 'Garden'], description: 'A contemporary townhouse in a secure gated community of 12 units. All bedrooms en-suite, a family lounge upstairs and a private garden. Close to the UN and international schools.' },
  { agent: 'agent', slug: 'upperhill-office', title: 'Grade A Office Floor in Upper Hill', type: 'commercial', status: 'for-rent', city: 'Nairobi', address: 'Ragati Road, Upper Hill', price: 850000, bedrooms: 0, bathrooms: 4, area: 600, featured: false, amenities: ['Raised floors', 'Air conditioning', 'Basement parking', 'Backup generator', 'High-speed lifts'], description: 'A full open-plan office floor in a green-certified tower. Floor-to-ceiling glazing, 1:4 parking ratio and 100% backup power. Monthly rent, service charge separate.' },
  { agent: 'agent2', slug: 'nyali-beach-villa', title: 'Beachfront Villa in Nyali', type: 'villa', status: 'for-sale', city: 'Mombasa', address: 'Mount Kenya Road, Nyali', price: 120000000, bedrooms: 6, bathrooms: 6, area: 700, featured: true, amenities: ['Private beach access', 'Infinity pool', 'Sea view', 'Staff quarters', 'Generator'], description: 'A Swahili-style villa directly on the ocean with an infinity pool, makuti-roofed lounge and six en-suite bedrooms. Private gate onto Nyali beach.' },
  { agent: 'agent2', slug: 'bamburi-apartment', title: 'Two-Bedroom Apartment near Bamburi Beach', type: 'apartment', status: 'for-rent', city: 'Mombasa', address: 'Links Road, Bamburi', price: 55000, bedrooms: 2, bathrooms: 2, area: 95, featured: false, amenities: ['Swimming pool', 'Sea breeze balcony', 'Parking', 'Borehole'], description: 'A breezy apartment five minutes from Bamburi beach, with a shared pool and a balcony catching the ocean breeze. Monthly rent.' },
  { agent: 'agent', slug: 'diani-plot', title: 'Half-Acre Beach Plot in Diani', type: 'land', status: 'for-sale', city: 'Mombasa', address: 'Diani Beach Road, Kwale', price: 28000000, bedrooms: 0, bathrooms: 0, area: 2023, featured: false, amenities: ['Ready title deed', 'Beach access', 'Electricity on site', 'Water connection'], description: 'A rare half-acre plot 200 metres from Diani beach, ideal for a holiday home or boutique hotel. Clean title, all utilities available.' },
  { agent: 'agent', slug: 'milimani-house', title: 'Three-Bedroom Bungalow in Milimani', type: 'house', status: 'for-sale', city: 'Kisumu', address: 'Aga Khan Road, Milimani', price: 21000000, bedrooms: 3, bathrooms: 2, area: 210, featured: true, amenities: ['Lake view', 'Garden', 'Garage', 'Borehole', 'Solar'], description: 'A well-kept bungalow on a quiet street with views of Lake Victoria. Large garden with fruit trees, a two-car garage and solar power.' },
  { agent: 'agent2', slug: 'kisumu-shop', title: 'Retail Shop on Oginga Odinga Street', type: 'commercial', status: 'for-rent', city: 'Kisumu', address: 'Oginga Odinga Street, CBD', price: 120000, bedrooms: 0, bathrooms: 1, area: 85, featured: false, amenities: ['Street frontage', 'Storage room', 'Security'], description: 'A ground-floor shop with wide street frontage in the busiest part of Kisumu CBD. Suitable for retail, pharmacy or banking agent.' },
  { agent: 'agent', slug: 'nakuru-family-home', title: 'Four-Bedroom Family Home in Milimani, Nakuru', type: 'house', status: 'sold', city: 'Nakuru', address: 'Kenyatta Avenue, Milimani', price: 26500000, bedrooms: 4, bathrooms: 3, area: 300, featured: false, amenities: ['Garden', 'DSQ', 'Water tank', 'Electric fence'], description: 'A spacious family home with a large garden, close to schools and the Nakuru Athletic Club. Recently sold.' },
  { agent: 'agent2', slug: 'naivasha-cottage', title: 'Lakeside Cottage in Naivasha', type: 'house', status: 'for-sale', city: 'Naivasha', address: 'Moi South Lake Road', price: 34000000, bedrooms: 3, bathrooms: 3, area: 240, featured: true, amenities: ['Lake frontage', 'Fireplace', 'Garden', 'Boat jetty', 'Solar'], description: 'A stone cottage with private frontage on Lake Naivasha, a fireplace for chilly evenings and a jetty. Weekend retreat 90 minutes from Nairobi.' },
  { agent: 'agent', slug: 'naivasha-land', title: 'Five-Acre Farm Land near Naivasha', type: 'land', status: 'for-sale', city: 'Naivasha', address: 'Kongoni Road', price: 15000000, bedrooms: 0, bathrooms: 0, area: 20234, featured: false, amenities: ['Fertile soil', 'Borehole', 'Fenced', 'Ready title'], description: 'Five fenced acres of fertile land with a working borehole, suitable for horticulture or a private ranch.' },
  { agent: 'agent2', slug: 'eldoret-apartment', title: 'Two-Bedroom Apartment in Elgon View', type: 'apartment', status: 'rented', city: 'Eldoret', address: 'Elgon View Estate', price: 35000, bedrooms: 2, bathrooms: 1, area: 80, featured: false, amenities: ['Parking', 'Security', 'Water storage'], description: 'A neat apartment in a quiet estate close to Eldoret town centre. Currently rented.' },
  { agent: 'agent', slug: 'eldoret-bungalow', title: 'Three-Bedroom Bungalow in Eldoret', type: 'house', status: 'for-sale', city: 'Eldoret', address: 'Kapsoya Estate', price: 12500000, bedrooms: 3, bathrooms: 2, area: 180, featured: false, amenities: ['Garden', 'Garage', 'Borehole'], description: 'A comfortable bungalow on an eighth-acre plot with a mature garden and borehole, ideal for a young family.' },
];

// YYYY-MM-DD in Nairobi time, `offset` days from today, moved off Sundays.
function dayFromToday(offset) {
  const d = new Date(Date.now() + 3 * 3600 * 1000);
  d.setUTCDate(d.getUTCDate() + offset);
  while (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + (offset < 0 ? -1 : 1));
  return d.toISOString().slice(0, 10);
}

async function seed({ quiet = false, keep = false } = {}) {
  const log = (...a) => { if (!quiet) console.log(...a); };

  if (keep) {
    // non-destructive: leave existing data alone, never drop indexes.
    // Old demo accounts keep their name, role, password and data; only the email changes.
    for (const u of USERS) {
      const old = LEGACY_EMAILS[u.key];
      if (!old || (await User.exists({ email: u.email })) || !(await User.exists({ email: old }))) continue;
      await User.updateOne({ email: old }, { $set: { email: u.email } });
      const inq = await Inquiry.updateMany({ email: old }, { $set: { email: u.email } });
      log(`Renamed ${old} -> ${u.email}${inq.modifiedCount ? ` (and ${inq.modifiedCount} inquiries)` : ''}`);
    }
    const taken = await User.find({ email: { $in: USERS.map((u) => u.email) } }).select('email');
    if (taken.length) {
      log(`Demo data already present (${taken.map((u) => u.email).join(', ')}). Nothing to do.`);
      return null;
    }
    await Promise.all([User, Property, Inquiry, Viewing].map((M) => M.createIndexes()));
    log('Keeping existing data; adding demo data');
  } else {
    await Promise.all([User, Property, Inquiry, Viewing].map((M) => M.deleteMany({})));
    await Promise.all([User, Property, Inquiry, Viewing].map((M) => M.syncIndexes()));
    log('Cleared users, properties, inquiries, viewings');
  }

  const users = {};
  for (const u of USERS) {
    users[u.key] = await User.create({ name: u.name, email: u.email, password: PASSWORD, role: u.role, phone: u.phone });
  }
  log(`Created ${USERS.length} users`);

  const props = {};
  for (const [i, p] of PROPERTIES.entries()) {
    const { agent, slug, ...data } = p;
    props[slug] = await Property.create({ ...data, images: img(i), agent: users[agent]._id });
  }
  log(`Created ${PROPERTIES.length} properties`);

  users.user.favorites = [props['karen-villa']._id, props['nyali-beach-villa']._id, props['naivasha-cottage']._id];
  await users.user.save();
  users.user2.favorites = [props['kilimani-apartment']._id];
  await users.user2.save();

  const viewing = (slug, who, offset, timeSlot, status, extra = {}) => {
    const date = dayFromToday(offset);
    const property = props[slug];
    return Viewing.create({
      property: property._id, user: users[who]._id, agent: property.agent,
      date: dateOnly(date), timeSlot, startsAt: slotStart(date, timeSlot), status,
      message: extra.message || '', statusNote: extra.statusNote || '',
      reminderSent: offset < 0 || Boolean(extra.reminderSent),
      fee: extra.fee || { amount: 0, paymentStatus: 'none' },
    });
  };

  const viewings = await Promise.all([
    viewing('karen-villa', 'user', -20, '10:00-11:00', 'completed', { message: 'Interested for my family of five.' }),
    viewing('kilimani-apartment', 'user2', -12, '14:00-15:00', 'completed', {
      fee: { amount: 500, paymentStatus: 'paid', mpesa: { phone: '254744500005', receiptNumber: 'SKD4X1Y2Z3' } },
    }),
    viewing('nyali-beach-villa', 'user', -40, '11:00-12:00', 'completed'),
    viewing('runda-townhouse', 'user2', -5, '09:00-10:00', 'declined', { statusNote: 'Owner travelling that week.' }),
    viewing('naivasha-cottage', 'user', 1, '15:00-16:00', 'confirmed', { message: 'Coming from Nairobi in the morning.', statusNote: 'Meet at the main gate.' }),
    viewing('kilimani-apartment', 'user', 3, '10:00-11:00', 'requested', { message: 'Is parking for two cars available?' }),
    viewing('milimani-house', 'user2', 4, '11:00-12:00', 'confirmed'),
    viewing('westlands-studio', 'user2', 2, '16:00-17:00', 'requested'),
    viewing('diani-plot', 'user', 6, '13:00-14:00', 'cancelled', { statusNote: 'Change of travel plans.' }),
    viewing('eldoret-bungalow', 'user2', 8, '09:00-10:00', 'requested'),
  ]);
  log(`Created ${viewings.length} viewings`);

  const inquiries = await Inquiry.create([
    { type: 'purchase', property: props['karen-villa']._id, agent: props['karen-villa'].agent, user: users.user._id, name: users.user.name, email: users.user.email, phone: users.user.phone, message: 'We loved the garden during the viewing. Would the owner consider this offer?', offerAmount: 88000000, status: 'contacted' },
    { type: 'purchase', property: props['kilimani-apartment']._id, agent: props['kilimani-apartment'].agent, user: users.user2._id, name: users.user2.name, email: users.user2.email, phone: users.user2.phone, message: 'I am a cash buyer and can close within 30 days.', offerAmount: 17500000, status: 'new' },
    { type: 'purchase', property: props['naivasha-cottage']._id, agent: props['naivasha-cottage'].agent, user: users.user._id, name: users.user.name, email: users.user.email, phone: users.user.phone, message: 'Is the boat jetty included in the sale?', status: 'new' },
    { type: 'purchase', property: props['nakuru-family-home']._id, agent: props['nakuru-family-home'].agent, user: users.user2._id, name: users.user2.name, email: users.user2.email, phone: users.user2.phone, message: 'Offer before it was sold.', offerAmount: 25000000, status: 'closed' },
    { type: 'general', name: 'Peter Otieno', email: 'peter.otieno@example.com', phone: '+254 755 600 006', subject: 'Selling my house', message: 'I would like to list my 3-bedroom house in Kisumu with you. What are your fees?', status: 'new' },
    { type: 'general', user: users.user2._id, name: users.user2.name, email: users.user2.email, subject: 'Mortgage partners', message: 'Do you work with any banks for mortgage pre-approval?', status: 'contacted' },
  ]);
  log(`Created ${inquiries.length} inquiries`);

  return { users, props, viewings, inquiries };
}

module.exports = { seed, PASSWORD, USERS, LEGACY_EMAILS };

if (require.main === module) {
  const connectDB = require('../config/db');
  connectDB()
    .then(async () => {
      console.log(`Seeding database "${mongoose.connection.name}" ...`);
      await seed({ keep: process.argv.includes('--keep') });
      console.log('\nDone. Demo logins (password: Password123!):');
      USERS.forEach((u) => console.log(`  ${u.role.padEnd(6)} ${u.email}`));
    })
    .catch((err) => { console.error('Seed failed:', err.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
}
