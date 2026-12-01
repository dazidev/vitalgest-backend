"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable("ambulances");
    if (!columns.km) {
      await queryInterface.addColumn("ambulances", "km", {
        type: Sequelize.INTEGER.UNSIGNED, allowNull: true,
      });
    }
    // Backfill existing rows only; never reset recorded mileage on subsequent runs.
    await queryInterface.bulkUpdate("ambulances", { km: 1000 }, { km: null });
    await queryInterface.changeColumn("ambulances", "km", {
      type: Sequelize.INTEGER.UNSIGNED, allowNull: false,
    });
  },
};
