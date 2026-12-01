import path from "node:path";
import * as Sequelize from "sequelize";
import { sequelize } from "../infrastructure/config/sequelize.adapter";

async function run() {
  try {
    await sequelize.authenticate();
    const migration = require(path.resolve(
      "src/infrastructure/models/store/sequelize/client/migrations/20261201000000-add-ambulance-km.js",
    ));
    await migration.up(sequelize.getQueryInterface(), Sequelize);
    console.log("Kilometraje obligatorio habilitado. Ambulancias existentes inicializadas en 1000 km.");
  } finally {
    await sequelize.close();
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : "No se pudo agregar el kilometraje de ambulancias");
  process.exitCode = 1;
});
