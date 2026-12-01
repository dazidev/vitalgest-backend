import path from "node:path";
import * as Sequelize from "sequelize";
import { sequelize } from "../infrastructure/config/sequelize.adapter";
import { seedMexicoGeography, validateMexicoGeography } from "../infrastructure/models/store/seed/mexico-geography.seed";
import { Delegation } from "../infrastructure/models/store/models.store";

async function run() {
  try {
    validateMexicoGeography();
    await sequelize.authenticate();
    const migration = require(path.resolve(
      "src/infrastructure/models/store/sequelize/client/migrations/20261130000000-add-geography-inegi-codes.js",
    ));
    await migration.up(sequelize.getQueryInterface(), Sequelize);
    const result = await sequelize.transaction(async (transaction) => {
      const delegationsBefore = await Delegation.findAll({
        attributes: ["id", "municipality_id"], order: [["id", "ASC"]], transaction, raw: true,
      });
      const summary = await seedMexicoGeography(transaction);
      const delegationsAfter = await Delegation.findAll({
        attributes: ["id", "municipality_id"], order: [["id", "ASC"]], transaction, raw: true,
      });
      if (JSON.stringify(delegationsBefore) !== JSON.stringify(delegationsAfter)) {
        throw new Error("Delegation relationships changed during geography import");
      }
      return { ...summary, delegationsPreserved: delegationsAfter.length };
    });
    console.log(JSON.stringify(result));
  } finally {
    await sequelize.close();
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : "No se pudo cargar el catálogo geográfico");
  process.exitCode = 1;
});
