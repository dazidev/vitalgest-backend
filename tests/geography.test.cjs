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

test("delegation geographic catalogs expose official codes while keeping internal IDs and envelopes", async (t) => {
  const { DelegationsService } = require("../src/presentation/services/delegations.service");
  const { State, Municipality } = require("../src/infrastructure/models/store/models.store");
  const state = { id: 7, name: "Aguascalientes", inegi_code: "01" };
  const municipality = { id: 99, name: "Aguascalientes", inegi_code: "01001", state_id: 7 };
  t.mock.method(State, "findAll", async () => [state]);
  t.mock.method(State, "findOne", async (options) => {
    assert.deepEqual(options.where, { id: state.id });
    return state;
  });
  t.mock.method(Municipality, "findAll", async (options) => {
    assert.deepEqual(options.where, { state_id: state.id });
    if (options.attributes) assert.ok(options.attributes.includes("inegi_code"));
    return [municipality];
  });
  const service = new DelegationsService();
  const states = await service.getStates();
  assert.equal(states.success, true);
  assert.equal(states.data[0].id, 7);
  assert.equal(states.data[0].inegi_code, "01");
  assert.equal(states.data[0].municipalities[0].id, 99);
  assert.equal(states.data[0].municipalities[0].inegi_code, "01001");
  const municipalities = await service.getMunicipalities(7);
  assert.deepEqual(municipalities, [{ id: 99, name: "Aguascalientes", inegi_code: "01001", state: { id: 7, inegi_code: "01" } }]);
});

test("single and paginated delegations return both geographic codes without changing their scope or shape", async (t) => {
  const { DelegationsService } = require("../src/presentation/services/delegations.service");
  const { Delegation } = require("../src/infrastructure/models/store/models.store");
  const { Op } = require("sequelize");
  const id = "11111111-1111-4111-8111-111111111111";
  const row = {
    id, name: "Delegación Aguascalientes, Aguascalientes",
    municipality: { id: 99, name: "Aguascalientes", inegi_code: "01001", state: { id: 7, name: "Aguascalientes", inegi_code: "01" } },
    pharmacy: { id: "pharmacy" }, createdAt: new Date(), updatedAt: new Date(),
  };
  const actor = { id: "user", role: "admin", delegationId: id };
  const validate = (options) => {
    assert.deepEqual(options.where[Op.and][1], { id });
    const municipality = options.include.find((entry) => entry.as === "municipality");
    assert.ok(municipality.attributes.includes("inegi_code"));
    assert.ok(municipality.include[0].attributes.includes("inegi_code"));
  };
  t.mock.method(Delegation, "findOne", async (options) => { validate(options); return row; });
  t.mock.method(Delegation, "findAndCountAll", async (options) => {
    validate(options);
    assert.equal(options.limit, 1);
    assert.equal(options.offset, 0);
    return { count: 5, rows: [row] };
  });
  const service = new DelegationsService();
  const single = await service.getDelegation(actor, id);
  const many = await service.getDelegations(actor, { limit: 1, offset: 0 });
  assert.equal(single.success, true);
  assert.equal(single.data.municipality.inegi_code, "01001");
  assert.equal(single.data.state.inegi_code, "01");
  assert.deepEqual(many, { success: true, data: [single.data], total: 5 });
  assert.equal(single.data.municipality.id, 99);
  assert.equal(single.data.state.id, 7);
  assert.deepEqual(single.data.pharmacy, row.pharmacy);
});

test("Swagger documents string INEGI codes in geographic catalogs and delegation responses", () => {
  const { swaggerSpec } = require("../src/docs/swagger");
  const schemas = swaggerSpec.components.schemas;
  assert.equal(schemas.DelegationStateGeography.properties.inegi_code.type, "string");
  assert.equal(schemas.DelegationStateGeography.properties.inegi_code.example, "01");
  assert.equal(schemas.DelegationMunicipalityGeography.properties.inegi_code.example, "01001");
  for (const path of ["/api/delegations/states", "/api/delegations/state/{stateId}/municipalities", "/api/delegations/many", "/api/delegations/one/{id}"]) {
    const operation = swaggerSpec.paths[path].get;
    assert.match(operation.description, /INEGI|inegi_code/);
    const schema = operation.responses[200].content["application/json"].schema;
    assert.ok(JSON.stringify(schema).includes("DelegationMunicipalityGeography"));
  }
  assert.equal(swaggerSpec.paths["/api/delegations/state/{stateId}/municipalities"].get.responses[200].content["application/json"].schema.type, "array");
});
