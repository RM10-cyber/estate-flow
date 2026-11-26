const cron = require('node-cron');
const Viewing = require('../models/Viewing');
const { sendEmail } = require('../utils/sendEmail');
const templates = require('../utils/emailTemplates');

/**
 * Sends a reminder for every confirmed viewing starting within the next 24 hours
 * that has not had one yet. Each viewing is claimed atomically (reminderSent:false -> true)
 * before emailing, so a reminder is sent at most once even if two runs overlap.
 */
async function sendViewingReminders(now = new Date()) {
  const windowEnd = new Date(now.getTime() + 24 * 3600 * 1000);
  const due = await Viewing.find({
    status: 'confirmed',
    reminderSent: false,
    startsAt: { $gt: now, $lte: windowEnd },
  }).select('_id');

  let sent = 0;
  for (const { _id } of due) {
    const claimed = await Viewing.findOneAndUpdate(
      { _id, reminderSent: false, status: 'confirmed' },
      { reminderSent: true },
      { returnDocument: 'after' }
    ).populate('property', 'title city address').populate('user', 'name email phone').populate('agent', 'name email phone');
    if (!claimed || !claimed.user || !claimed.property) continue;

    const result = await sendEmail({ to: claimed.user.email, ...templates.viewingReminder(claimed, claimed.property, claimed.user, claimed.agent) });
    if (result.ok) sent += 1;
    else await Viewing.updateOne({ _id }, { reminderSent: false }); // retry on the next run
  }
  return { checked: due.length, sent };
}

let task;
// Runs hourly at minute 0 (plus once at startup so a restart doesn't skip an hour).
function startReminderJob() {
  if (task) return task;
  const run = () => sendViewingReminders()
    .then(({ sent }) => { if (sent) console.log(`[cron] sent ${sent} viewing reminder(s)`); })
    .catch((err) => console.error('[cron] reminder job failed:', err.message));
  task = cron.schedule('0 * * * *', run);
  run();
  console.log('[cron] viewing reminder job scheduled (hourly)');
  return task;
}

module.exports = { sendViewingReminders, startReminderJob };
