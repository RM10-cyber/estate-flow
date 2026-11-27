const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const config = require('./config');
const sanitize = require('./middleware/sanitize');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: config.clientUrl, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(sanitize);
if (!config.isTest) app.use(morgan(config.isProd ? 'combined' : 'dev'));

app.get('/api/health', (req, res) => res.json({ success: true, data: { status: 'ok', env: config.env } }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/properties', require('./routes/properties'));
app.use('/api/viewings', require('./routes/viewings'));
app.use('/api/inquiries', require('./routes/inquiries'));
app.use('/api/users', require('./routes/users'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/reports', require('./routes/reports'));
// M-Pesa (Daraja) callback. Daraja ignores callback URLs containing the word "mpesa", so the public
// path is /api/payments/callback; /api/mpesa/callback stays as an alias for older configs.
const paymentsRouter = require('./routes/payments');
app.use('/api/payments', paymentsRouter);
app.use('/api/mpesa', paymentsRouter);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
