require('dotenv').config();
const { Sequelize } = require('sequelize');

const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: 'postgres',
  logging: false
});

const User = require('./user')(sequelize);
const Subscription = require('./subscription')(sequelize);
const Monitor = require('./monitor')(sequelize);
const MonitorRun = require('./monitorRun')(sequelize);

User.hasOne(Subscription, { onDelete: 'CASCADE' });
Subscription.belongsTo(User);

User.hasMany(Monitor, { onDelete: 'CASCADE' });
Monitor.belongsTo(User);

Monitor.hasMany(MonitorRun, { onDelete: 'CASCADE' });
MonitorRun.belongsTo(Monitor);

async function migrate() {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });
  console.log('DB synced');
}

if (require.main === module) {
  const cmd = process.argv[2];
  if (cmd === 'migrate') migrate();
}

module.exports = { sequelize, User, Subscription, Monitor, MonitorRun };
