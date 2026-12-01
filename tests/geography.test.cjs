const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mexicoGeography: catalog } = require("../src/infrastructure/models/store/seed/mexico-geography.data");
const { validateMexicoGeography, planMexicoGeography, seedMexicoGeography } = require("../src/infrastructure/models/store/seed/mexico-geography.seed");

const legacyStates = [{ id: 1, name: "Jalisco" }, { id: 2, name: "San Luis Potosí" }, { id: 3, name: "Guanajuato" }];
const legacyMunicipalities = [
  { id: 1, name: "Ameca", state_id: 1 }, { id: 2, name: "Tala", state_id: 1 },
  { id: 3, name: "Guadalajara", state_id: 1 }, { id: 4, name: "San Luis Potosí", state_id: 2 },
  { id: 5, name: "Rio verde", state_id: 2 }, { id: 6, name: "Matehuala", state_id: 2 },
  { id: 7, name: "Leon", state_id: 3 }, { id: 8, name: "Abasolo", state_id: 3 },
  { id: 9, name: "San Miguel de Allende", state_id: 3 },
];

test("INEGI snapshot covers all entities, source counts, CDMX and distinct homonymous municipalities", () => {
  validateMexicoGeography();
  const counts = [11, 7, 5, 13, 38, 10, 124, 67, 16, 39, 46, 85, 84, 125, 125, 113, 36, 20, 51, 570, 217, 18, 11, 59, 20, 72, 17, 43, 60, 212, 106, 58];
  assert.deepEqual(catalog.states.map((state) => state.municipalities.length), counts);
  assert.equal(counts.reduce((sum, count) => sum + count, 0), 2478);
  assert.equal(catalog.states.find((state) => state.code === "09").name, "Ciudad de México");
  const oaxaca = catalog.states.find((state) => state.code === "20");
  assert.deepEqual(oaxaca.municipalities.filter((row) => row.name === "San Juan Mixtepec").map((row) => row.code), ["20208", "20209"]);
  assert.equal(catalog.states.find((state) => state.code === "24").municipalities.find((row) => row.code === "24059").name, "Villa de Pozos");
});

test("incomplete, duplicate, wrongly related or altered snapshots are rejected", () => {
  for (const mutate of [
    (copy) => copy.states.pop(),
    (copy) => copy.states[0].municipalities.pop(),
    (copy) => { copy.states[0].municipalities[1].code = copy.states[0].municipalities[0].code; },
    (copy) => { copy.states[0].municipalities[0].code = "02001"; },
    (copy) => { copy.states[0].municipalities[0].name = "Altered name"; },
  ]) {
    const copy = structuredClone(catalog);
    mutate(copy);
    assert.throws(() => validateMexicoGeography(copy));
  }
});

test("legacy geography keeps IDs, corrects spelling and reconciles only within the matching entity", () => {
  const plan = planMexicoGeography(legacyStates, legacyMunicipalities);
  assert.equal(plan.stateCreates.length, 29);
  assert.equal(plan.municipalityCreates.length, 2469);
  assert.deepEqual(plan.stateUpdates.map(({ id, inegi_code }) => ({ id, inegi_code })), [
    { id: 3, inegi_code: "11" }, { id: 1, inegi_code: "14" }, { id: 2, inegi_code: "24" },
  ]);
  assert.deepEqual(plan.municipalityUpdates.find((row) => row.id === 1), { id: 1, name: "Ameca", inegi_code: "14006", stateCode: "14" });
  assert.equal(plan.municipalityUpdates.find((row) => row.id === 5).name, "Rioverde");
  assert.equal(plan.municipalityUpdates.find((row) => row.id === 7).name, "León");
  assert.ok(plan.municipalityCreates.some((row) => row.name === "Abasolo" && row.stateCode === "05"));
  assert.ok(plan.municipalityCreates.some((row) => row.inegi_code === "20208"));
  assert.ok(plan.municipalityCreates.some((row) => row.inegi_code === "20209"));
});

test("ambiguous or unrecognized existing records fail instead of merging or deleting data", () => {
  assert.throws(() => planMexicoGeography([...legacyStates, { id: 4, name: "Jalisco" }], legacyMunicipalities), /Ambiguous/);
  assert.throws(() => planMexicoGeography(legacyStates, [...legacyMunicipalities, { id: 10, name: "Not a municipality", state_id: 1 }]), /unmatched/);
  assert.throws(() => planMexicoGeography([{ id: 1, name: "Oaxaca" }], [{ id: 1, name: "San Juan Mixtepec", state_id: 1 }]), /Ambiguous/);
  assert.throws(() => planMexicoGeography(legacyStates, [{ id: 10, name: "Ameca", state_id: 3, inegi_code: "14006" }]), /relationship/);
});

test("catalog seeding preserves existing IDs and is idempotent with bounded bulk inserts", async (t) => {
  const { State, Municipality } = require("../src/infrastructure/models/store/models.store");
  const states = structuredClone(legacyStates);
  const municipalities = structuredClone(legacyMunicipalities);
  const tx = { LOCK: { UPDATE: "UPDATE" } };
  for (const [model, rows] of [[State, states], [Municipality, municipalities]]) {
    t.mock.method(model, "findAll", async (options) => {
      assert.equal(options.transaction, tx);
      return rows;
    });
    t.mock.method(model, "update", async (values, options) => {
      assert.equal(options.transaction, tx);
      Object.assign(rows.find((row) => row.id === options.where.id), values);
    });
    t.mock.method(model, "bulkCreate", async (additions, options) => {
      assert.equal(options.transaction, tx);
      assert.ok(additions.length <= 250);
      for (const row of additions) rows.push({ id: rows.length + 1, ...row });
    });
  }
  const first = await seedMexicoGeography(tx);
  assert.deepEqual(first, { states: 32, municipalities: 2478, statesCreated: 29, statesUpdated: 3, municipalitiesCreated: 2469, municipalitiesUpdated: 9 });
  assert.equal(states.find((row) => row.id === 1).inegi_code, "14");
  assert.equal(municipalities.find((row) => row.id === 1).inegi_code, "14006");
  assert.equal(municipalities.find((row) => row.id === 2).inegi_code, "14083");
  const second = await seedMexicoGeography(tx);
  assert.deepEqual(second, { states: 32, municipalities: 2478, statesCreated: 0, statesUpdated: 0, municipalitiesCreated: 0, municipalitiesUpdated: 0 });
  const empty = planMexicoGeography([], []);
  assert.equal(empty.stateCreates.length, 32);
  assert.equal(empty.municipalityCreates.length, 2478);
});

test("geography schema upgrade is repeatable and only adds nullable unique official codes", async () => {
  const migration = require("../src/infrastructure/models/store/sequelize/client/migrations/20261130000000-add-geography-inegi-codes.js");
  const Sequelize = require("sequelize");
  const columns = { states: {}, municipalities: {} };
  const indexes = { states: [], municipalities: [] };
  const added = [];
  const queryInterface = {
    describeTable: async (table) => columns[table],
    showIndex: async (table) => indexes[table],
    addColumn: async (table, name, definition) => {
      assert.equal(definition.allowNull, true);
      assert.equal(definition.defaultValue, null);
      columns[table][name] = definition;
      added.push([table, name]);
    },
    addIndex: async (table, fields, options) => {
      assert.deepEqual(fields, ["inegi_code"]);
      assert.equal(options.unique, true);
      indexes[table].push(options);
    },
  };
  await migration.up(queryInterface, Sequelize);
  await migration.up(queryInterface, Sequelize);
  assert.deepEqual(added, [["states", "inegi_code"], ["municipalities", "inegi_code"]]);
  assert.equal(indexes.states.length, 1);
  assert.equal(indexes.municipalities.length, 1);
});
