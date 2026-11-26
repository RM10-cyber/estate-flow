const assert = require('assert/strict');
const { section, test, futureDate } = require('../helpers');
const User = require('../../models/User');
const Property = require('../../models/Property');
const Inquiry = require('../../models/Inquiry');
const Viewing = require('../../models/Viewing');
const { allSlots, slotStart, dateOnly, checkBookable } = require('../../utils/slots');

module.exports = () => {
  section('Models: User, Property, Inquiry, Viewing');

  const email = `model-${Date.now()}@test.local`;
  let user;
  let property;

  test('User hashes password with bcrypt (cost 12) and hides it from JSON', async () => {
    user = await User.create({ name: 'Model Test', email, password: 'Password123!' });
    const withPw = await User.findById(user._id).select('+password');
    assert.match(withPw.password, /^\$2[aby]\$12\$/);
    assert.equal(await withPw.matchPassword('Password123!'), true);
    assert.equal(JSON.stringify(user).includes('password'), false);
    assert.equal(user.role, 'user');
  });

  test('User rejects invalid role', async () => {
    await assert.rejects(User.create({ name: 'X', email: `r-${email}`, password: 'Password123!', role: 'buyer' }), /role/);
  });

  test('Property validates type and status enums', async () => {
    await assert.rejects(Property.create({ title: 't', description: 'd', price: 1, type: 'castle', city: 'c', address: 'a' }), /type/);
    property = await Property.create({ title: 'Model home', description: 'd', price: 100, type: 'house', city: 'Nairobi', address: 'x', agent: user._id });
    assert.equal(property.status, 'for-sale');
  });

  test('Inquiry of type purchase requires a property', async () => {
    await assert.rejects(Inquiry.create({ type: 'purchase', name: 'a', email: 'a@b.co', message: 'm' }), /property/i);
    const general = await Inquiry.create({ type: 'general', name: 'a', email: 'a@b.co', message: 'hello' });
    assert.equal(general.status, 'new');
  });

  test('Viewing unique index blocks a double-booked slot, but frees it when cancelled', async () => {
    await Viewing.init();
    const date = futureDate(5);
    const slot = allSlots()[0];
    const base = { property: property._id, user: user._id, date: dateOnly(date), timeSlot: slot, startsAt: slotStart(date, slot) };
    const v1 = await Viewing.create(base);
    await assert.rejects(Viewing.create(base), (e) => e.code === 11000);
    v1.status = 'cancelled';
    await v1.save();
    assert.equal(v1.active, false);
    const v2 = await Viewing.create(base);
    assert.equal(v2.active, true);
    await Viewing.deleteMany({ property: property._id });
  });

  test('slot helper builds working-hour slots and rejects past dates and Sundays', () => {
    assert.deepEqual(allSlots().slice(0, 2), ['09:00-10:00', '10:00-11:00']);
    assert.equal(allSlots().at(-1), '16:00-17:00');
    assert.match(checkBookable('2020-01-06', '09:00-10:00'), /past/);
    assert.match(checkBookable('2030-01-06', '09:00-10:00'), /days ahead|not available/); // 2030-01-06 is a Sunday
    assert.match(checkBookable('2026-02-30', '09:00-10:00'), /format/);
    assert.equal(checkBookable(futureDate(3), '10:00-11:00'), null);
    assert.match(checkBookable(futureDate(3), '08:00-09:00'), /Invalid time slot/);
  });

  test('cleanup model fixtures', async () => {
    await Promise.all([User.deleteOne({ _id: user._id }), Property.deleteOne({ _id: property._id }), Inquiry.deleteMany({ email: 'a@b.co' })]);
  });
};
