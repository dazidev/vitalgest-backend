import path from "node:path";
import * as Sequelize from "sequelize";
import { sequelize } from "../infrastructure/config/sequelize.adapter";

async function run() {
  try {
    await sequelize.authenticate();
    const migration = require(path.resolve(
      "src/infrastructure/models/store/sequelize/client/migrations/20261130000001-add-delegation-identifier.js",
    ));
    await migration.up(sequelize.getQueryInterface(), Sequelize);
    console.log("Identificador opcional habilitado y unicidad por nombre aplicada sin borrar delegaciones.");
  } finally {
    await sequelize.close();
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : "No se pudo aplicar la migración de delegaciones");
  process.exitCode = 1;
});
