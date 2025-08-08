const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const MonitorRun = sequelize.define('MonitorRun', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    status: { type: DataTypes.STRING }, // ok | changed | keyword_found | error
    message: { type: DataTypes.TEXT }
  });
  return MonitorRun;
};
