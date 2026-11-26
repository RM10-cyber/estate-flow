const assert = require('assert/strict');
const { section, test, expectStatus } = require('../helpers');
const Viewing = require('../../models/Viewing');
const { outbox } = require('../../utils/sendEmail');
const { sendViewingReminders } = require('../../jobs/reminders');

module.exports = (ctx) => {
  section('Viewing reminder job (24 hours before, sent once)');

  let p; let soonId; let laterId; let requestedId;
  const reminders = (email) => outbox.filter((m) => m.to === email && /Reminder/.test(m.subject));

  test('setup: confirmed viewing in 5h, confirmed in 3 days, requested in 5h', async () => {
    p = ctx.prop;
    // dates far in the future keep these fixtures clear of real slots; startsAt drives the job
    const mk = (hours, status, timeSlot) => Viewing.create({
      property: p.ids.studio, user: p.user.user._id, agent: p.agent.user._id,
      date: new Date('2099-01-05T00:00:00Z'), timeSlot,
      startsAt: new Date(Date.now() + hours * 3600 * 1000), status,
    });
    soonId = (await mk(5, 'confirmed', '09:00-10:00'))._id;
    laterId = (await mk(72, 'confirmed', '10:00-11:00'))._id;
    requestedId = (await mk(5, 'requested', '11:00-12:00'))._id;
  });

  test('job reminds only confirmed viewings within 24h', async () => {
    const before = reminders(p.user.user.email).length;
    const result = await sendViewingReminders();
    assert.ok(result.sent >= 1);
    assert.equal(reminders(p.user.user.email).length, before + 1);
    assert.equal((await Viewing.findById(soonId)).reminderSent, true);
    assert.equal((await Viewing.findById(laterId)).reminderSent, false);
    assert.equal((await Viewing.findById(requestedId)).reminderSent, false);
    const mail = reminders(p.user.user.email).at(-1);
    assert.match(mail.html, /Family villa|Studio for rent/);
  });

  test('running again does not send a second reminder', async () => {
    const before = reminders(p.user.user.email).length;
    await sendViewingReminders();
    assert.equal(reminders(p.user.user.email).length, before);
  });

  test('POST /admin/jobs/reminders runs the job (admin only)', async () => {
    expectStatus(await p.user.client.post('/admin/jobs/reminders'), 403);
    const res = await p.admin.client.post('/admin/jobs/reminders');
    expectStatus(res, 200);
    assert.equal(typeof res.body.data.sent, 'number');
  });

  test('cleanup', async () => {
    await Viewing.deleteMany({ _id: { $in: [soonId, laterId, requestedId] } });
  });
};
