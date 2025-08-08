const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const Subscription = sequelize.define('Subscription', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    stripeCustomerId: DataTypes.STRING,
    stripeSubId: DataTypes.STRING,
    status: { type: DataTypes.STRING, defaultValue: 'inactive' },
    plan: { type: DataTypes.STRING, defaultValue: 'free' },
    monitorsLimit: { type: DataTypes.INTEGER, defaultValue: 1 },
    checkIntervalSec: { type: DataTypes.INTEGER, defaultValue: 3600 }
  });
  return Subscription;
};
