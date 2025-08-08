const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const Monitor = sequelize.define('Monitor', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    url: { type: DataTypes.TEXT, allowNull: false },
    // Optional CSS selector for element-level tracking
    selector: { type: DataTypes.TEXT, allowNull: true },
    // Mode controls how the monitor decides alerts: change | keyword | regex | visual
    mode: { type: DataTypes.STRING, defaultValue: 'change' },
    keyword: { type: DataTypes.STRING, allowNull: true },
    regexPattern: { type: DataTypes.STRING, allowNull: true },
    // If provided, overrides the user's subscription interval (must be >= min allowed)
    intervalSec: { type: DataTypes.INTEGER, allowNull: true },
    webhookUrl: { type: DataTypes.TEXT, allowNull: true },
    useJS: { type: DataTypes.BOOLEAN, defaultValue: false },
    lastHash: { type: DataTypes.STRING },
    active: { type: DataTypes.BOOLEAN, defaultValue: true }
  });
  return Monitor;
};
