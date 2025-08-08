const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const Monitor = sequelize.define('Monitor', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    url: { type: DataTypes.TEXT, allowNull: false },
    keyword: { type: DataTypes.STRING, allowNull: true },
    lastHash: { type: DataTypes.STRING },
    active: { type: DataTypes.BOOLEAN, defaultValue: true }
  });
  return Monitor;
};
