"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable("delegations");
    if (!columns.identifier) {
      await queryInterface.addColumn("delegations", "identifier", {
        type: Sequelize.STRING(20), allowNull: true, defaultValue: null,
      });
    }
    // Existing names and IDs are preserved; enforce case-insensitive uniqueness.
    await queryInterface.sequelize.query(
      "ALTER TABLE `delegations` MODIFY `name` VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL",
    );
    let indexes = await queryInterface.showIndex("delegations");
    if (!indexes.some((index) => index.name === "uq_delegations_name")) {
      await queryInterface.addIndex("delegations", ["name"], { name: "uq_delegations_name", unique: true });
    }
    if (!indexes.some((index) => index.name === "idx_delegations_municipality")) {
      await queryInterface.addIndex("delegations", ["municipality_id"], { name: "idx_delegations_municipality" });
    }
    indexes = await queryInterface.showIndex("delegations");
    for (const index of indexes) {
      if (index.unique && index.fields.length === 1 && index.fields[0].attribute === "municipality_id") {
        await queryInterface.removeIndex("delegations", index.name);
      }
    }
  },
};
