"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    for (const [table, length] of [["states", 2], ["municipalities", 5]]) {
      const columns = await queryInterface.describeTable(table);
      if (!columns.inegi_code) {
        await queryInterface.addColumn(table, "inegi_code", {
          type: Sequelize.STRING(length), allowNull: true, defaultValue: null,
        });
      }
      const indexes = await queryInterface.showIndex(table);
      const name = `uq_${table}_inegi_code`;
      if (!indexes.some((index) => index.name === name)) {
        await queryInterface.addIndex(table, ["inegi_code"], { name, unique: true });
      }
    }
  },
  async down(queryInterface) {
    for (const table of ["municipalities", "states"]) {
      const columns = await queryInterface.describeTable(table);
      if (columns.inegi_code) await queryInterface.removeColumn(table, "inegi_code");
    }
  },
};
