require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { sequelize } = require('./models');
const auth = require('./auth');
const billing = require('./billing');
const monitors = require('./monitors');
const webhook = require('./webhook');

const app = express();
app.use(cors({ origin: process.env.SITE_URL, credentials: true }));
app.use(bodyParser.json());

app.use('/api/auth', auth);
app.use('/api/billing', billing);
app.use('/api/monitors', monitors);
app.use('/api/stripe', webhook);

const port = 3000;
app.listen(port, async () => {
  await sequelize.authenticate();
  console.log(`API running on http://localhost:${port}`);
});
