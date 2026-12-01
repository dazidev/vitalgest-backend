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
    id, name: "Delegación Aguascalientes SUR, Aguascalientes", identifier: "SUR",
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
  assert.equal(single.data.identifier, "SUR");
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

test("delegation identifiers accept optional text or numbers up to 20 characters", () => {
  const { DelegationEntityDto } = require("../src/application/dtos/delegation-entity.dto");
  for (const [value, expected] of [[undefined, undefined], [null, undefined], ["", undefined], ["   ", undefined], [" SUR ", "SUR"], ["Zona Sur", "Zona Sur"], [3, "3"], [0, "0"], ["1".repeat(20), "1".repeat(20)]]) {
    const [error, dto] = DelegationEntityDto.create({ municipalityId: 1, identifier: value });
    assert.equal(error, undefined);
    assert.equal(dto.identifier, expected);
  }
  for (const value of ["a".repeat(21), {}, [], false, Infinity, NaN]) {
    assert.equal(DelegationEntityDto.create({ municipalityId: 1, identifier: value })[0], "INVALID_DELEGATION_IDENTIFIER");
  }
});

test("delegation creation formats identifiers, preserves the response and rolls back name collisions", async (t) => {
  const { DelegationsService } = require("../src/presentation/services/delegations.service");
  const { DelegationEntityDto } = require("../src/application/dtos/delegation-entity.dto");
  const { Municipality, Delegation, Pharmacy } = require("../src/infrastructure/models/store/models.store");
  const { sequelize } = require("../src/infrastructure/config/sequelize.adapter");
  const { LogsService } = require("../src/presentation/services/logs.service");
  const { UniqueConstraintError } = require("sequelize");
  const actor = { id: "11111111-1111-4111-8111-111111111111", role: "general_admin", delegationId: "d" };
  for (const [identifier, suffix, duplicate] of [[undefined, "", false], [" SUR ", " SUR", false], ["Zona Sur", " Zona Sur", false], [3, " 3", false], ["sur", " sur", true], [undefined, "", true]]) {
    await t.test(`${String(identifier)} duplicate=${duplicate}`, async (t) => {
      const tx = { LOCK: { UPDATE: "UPDATE" }, commit: t.mock.fn(async () => {}), rollback: t.mock.fn(async () => {}) };
      t.mock.method(sequelize, "transaction", async () => tx);
      t.mock.method(Municipality, "findOne", async () => ({ name: "Ameca", state: { name: "Jalisco" } }));
      t.mock.method(Delegation, "create", async (values, options) => {
        assert.equal(options.transaction, tx);
        assert.equal(values.name, `Delegación Ameca${suffix}, Jalisco`);
        if (duplicate) throw new UniqueConstraintError({ message: "Duplicate name", errors: [] });
        return { id: "22222222-2222-4222-8222-222222222222", ...values };
      });
      const pharmacy = t.mock.method(Pharmacy, "create", async (values) => {
        assert.equal(values.delegation_id, "22222222-2222-4222-8222-222222222222");
        return { id: "pharmacy" };
      });
      const logs = t.mock.method(LogsService.prototype, "create", async () => {});
      const [, dto] = DelegationEntityDto.create({ municipalityId: 1, identifier });
      const service = new DelegationsService();
      if (duplicate) {
        await assert.rejects(service.createDelegation(actor, dto, actor.id), (error) => error === "DELEGATION_NAME_ALREADY_EXISTS");
        assert.equal(tx.rollback.mock.callCount(), 1);
        assert.equal(tx.commit.mock.callCount(), 0);
        assert.equal(pharmacy.mock.callCount(), 0);
        assert.equal(logs.mock.callCount(), 0);
      } else {
        const response = JSON.parse(JSON.stringify(await service.createDelegation(actor, dto, actor.id)));
        assert.equal(response.success, true);
        assert.equal(Array.isArray(response.data), true);
        assert.equal(response.data[0].name, `Delegación Ameca${suffix}, Jalisco`);
        assert.equal(response.data[0].identifier, dto.identifier ?? null);
        assert.equal(tx.commit.mock.callCount(), 1);
        assert.equal(tx.rollback.mock.callCount(), 0);
      }
    });
  }
});

test("editing a delegation preserves its stored identifier and handles duplicate target names", async (t) => {
  const { DelegationsService } = require("../src/presentation/services/delegations.service");
  const { Municipality, Delegation } = require("../src/infrastructure/models/store/models.store");
  const { sequelize } = require("../src/infrastructure/config/sequelize.adapter");
  const { LogsService } = require("../src/presentation/services/logs.service");
  const { UniqueConstraintError } = require("sequelize");
  const actor = { id: "11111111-1111-4111-8111-111111111111", role: "general_admin", delegationId: "d" };
  for (const duplicate of [false, true]) {
    await t.test(`duplicate=${duplicate}`, async (t) => {
      const tx = { LOCK: { UPDATE: "UPDATE" }, commit: t.mock.fn(async () => {}), rollback: t.mock.fn(async () => {}) };
      t.mock.method(sequelize, "transaction", async () => tx);
      t.mock.method(Municipality, "findOne", async () => ({ name: "Tala", state: { name: "Jalisco" } }));
      t.mock.method(Delegation, "findOne", async () => ({
        id: "22222222-2222-4222-8222-222222222222", name: "Delegación Ameca Zona Sur, Jalisco", identifier: "Zona Sur", municipality_id: 1,
        update: async (values) => {
          assert.equal(values.name, "Delegación Tala Zona Sur, Jalisco");
          if (duplicate) throw new UniqueConstraintError({ message: "Duplicate name", errors: [] });
        },
      }));
      t.mock.method(LogsService.prototype, "create", async () => {});
      const service = new DelegationsService();
      const operation = service.editDelegation(actor, { id: "22222222-2222-4222-8222-222222222222", municipalityId: 2 }, actor.id);
      if (duplicate) {
        await assert.rejects(operation, (error) => error === "DELEGATION_NAME_ALREADY_EXISTS");
        assert.equal(tx.rollback.mock.callCount(), 1);
      } else assert.deepEqual(await operation, { success: true });
    });
  }
});

test("Swagger describes optional 20-character identifiers and the actual creation response", () => {
  const { swaggerSpec } = require("../src/docs/swagger");
  const operation = swaggerSpec.paths["/api/delegations/create"].post;
  const body = operation.requestBody.content["application/json"].schema;
  assert.deepEqual(body.required, ["municipalityId"]);
  assert.equal(body.properties.identifier.oneOf[0].maxLength, 20);
  assert.equal(body.properties.identifier.oneOf[1].type, "number");
  assert.equal(operation.responses[200].content["application/json"].schema.properties.data.type, "array");
  assert.ok(operation.responses[400].description.includes("DELEGATION_NAME_ALREADY_EXISTS"));
});

test("delegation migration adds name uniqueness before removing municipality uniqueness", async () => {
  const migration = require("../src/infrastructure/models/store/sequelize/client/migrations/20261130000001-add-delegation-identifier.js");
  const Sequelize = require("sequelize");
  const columns = {};
  const indexes = [{ name: "uq_delegations_municipality", unique: true, fields: [{ attribute: "municipality_id" }] }];
  const events = [];
  const queryInterface = {
    sequelize: { query: async (sql) => { assert.match(sql, /utf8mb4_unicode_ci/); } },
    describeTable: async () => columns,
    addColumn: async (_table, name, definition) => {
      assert.equal(definition.type.options.length, 20);
      assert.equal(definition.defaultValue, null);
      columns[name] = definition;
    },
    showIndex: async () => [...indexes],
    addIndex: async (_table, fields, options) => {
      events.push(options.name);
      indexes.push({ ...options, fields: fields.map((attribute) => ({ attribute })) });
    },
    removeIndex: async (_table, name) => {
      assert.ok(indexes.some((index) => index.name === "uq_delegations_name" && index.unique));
      assert.ok(indexes.some((index) => index.name === "idx_delegations_municipality"));
      events.push(name);
      indexes.splice(indexes.findIndex((index) => index.name === name), 1);
    },
  };
  await migration.up(queryInterface, Sequelize);
  await migration.up(queryInterface, Sequelize);
  assert.deepEqual(events, ["uq_delegations_name", "idx_delegations_municipality", "uq_delegations_municipality"]);
});

test("editing identifier distinguishes omission from clearing and retains its 20-character validation", () => {
  const { DelegationEntityDto } = require("../src/application/dtos/delegation-entity.dto");
  const id = "22222222-2222-4222-8222-222222222222";
  for (const [identifier, expected] of [[undefined, undefined], [null, null], ["", null], ["  ", null], [" Norte ", "Norte"], ["Zona Norte", "Zona Norte"], [3, "3"], [0, "0"], ["a".repeat(20), "a".repeat(20)]]) {
    const [error, dto] = DelegationEntityDto.edit({ id, municipalityId: 1, identifier });
    assert.equal(error, undefined);
    assert.equal(dto.identifier, expected);
  }
  for (const identifier of ["a".repeat(21), {}, [], false, NaN, Infinity]) {
    assert.equal(DelegationEntityDto.edit({ id, municipalityId: 1, identifier })[0], "INVALID_DELEGATION_IDENTIFIER");
  }
});

test("editing identifier regenerates its exact name position and rolls back collisions", async (t) => {
  const { DelegationsService } = require("../src/presentation/services/delegations.service");
  const { DelegationEntityDto } = require("../src/application/dtos/delegation-entity.dto");
  const { Municipality, Delegation } = require("../src/infrastructure/models/store/models.store");
  const { sequelize } = require("../src/infrastructure/config/sequelize.adapter");
  const { LogsService } = require("../src/presentation/services/logs.service");
  const { UniqueConstraintError } = require("sequelize");
  const id = "22222222-2222-4222-8222-222222222222";
  const actor = { id: "11111111-1111-4111-8111-111111111111", role: "general_admin", delegationId: id };
  for (const scenario of [
    { identifier: undefined, expected: "Sur", unchanged: true },
    { identifier: "Sur", expected: "Sur", unchanged: true },
    { identifier: " Norte ", expected: "Norte" },
    { identifier: "Zona Norte", expected: "Zona Norte" },
    { identifier: 3, expected: "3" },
    { identifier: 0, expected: "0" },
    { identifier: null, expected: null },
    { identifier: "", expected: null },
    { identifier: "  ", expected: null },
    { identifier: "norte", expected: "norte", duplicate: true },
    { identifier: null, expected: null, duplicate: true },
  ]) {
    await t.test(JSON.stringify(scenario), async (t) => {
      const tx = { LOCK: { UPDATE: "UPDATE" }, commit: t.mock.fn(async () => {}), rollback: t.mock.fn(async () => {}) };
      t.mock.method(sequelize, "transaction", async () => tx);
      t.mock.method(Municipality, "findOne", async () => ({ name: "Ameca", state: { name: "Jalisco" } }));
      const row = { id, name: "Delegación Ameca Sur, Jalisco", identifier: "Sur", municipality_id: 1 };
      const update = t.mock.fn(async (values, options) => {
        assert.equal(options.transaction, tx);
        assert.equal(values.name, `Delegación Ameca${scenario.expected === null ? "" : ` ${scenario.expected}`}, Jalisco`);
        assert.equal(values.identifier, scenario.expected);
        if (scenario.duplicate) throw new UniqueConstraintError({ message: "Duplicate name", errors: [] });
        Object.assign(row, values);
      });
      t.mock.method(Delegation, "findOne", async () => ({ ...row, update }));
      const log = t.mock.method(LogsService.prototype, "create", async () => {});
      const [, dto] = DelegationEntityDto.edit({ id, municipalityId: 1, identifier: scenario.identifier });
      const operation = new DelegationsService().editDelegation(actor, dto, actor.id);
      if (scenario.duplicate) {
        await assert.rejects(operation, (error) => error === "DELEGATION_NAME_ALREADY_EXISTS");
        assert.equal(row.identifier, "Sur");
        assert.equal(row.name, "Delegación Ameca Sur, Jalisco");
        assert.equal(tx.rollback.mock.callCount(), 1);
        assert.equal(tx.commit.mock.callCount(), 0);
        assert.equal(log.mock.callCount(), 0);
      } else {
        assert.deepEqual(await operation, { success: true });
        assert.equal(update.mock.callCount(), scenario.unchanged ? 0 : 1);
        assert.equal(tx.commit.mock.callCount(), 1);
        assert.equal(tx.rollback.mock.callCount(), 0);
      }
    });
  }
});

test("Swagger exposes identifier in creation and reads and documents editing and name conflicts", () => {
  const { swaggerSpec } = require("../src/docs/swagger");
  const paths = swaggerSpec.paths;
  const create = paths["/api/delegations/create"].post.responses[200].content["application/json"].schema.properties.data.items;
  const many = paths["/api/delegations/many"].get.responses[200].content["application/json"].schema.properties.data.items;
  const one = paths["/api/delegations/one/{id}"].get.responses[200].content["application/json"].schema.properties.data;
  for (const schema of [create, many, one]) {
    assert.equal(schema.properties.identifier.type, "string");
    assert.equal(schema.properties.identifier.nullable, true);
    assert.equal(schema.properties.identifier.maxLength, 20);
  }
  const edit = paths["/api/delegations/edit/{id}"].put;
  assert.equal(edit.requestBody.content["application/json"].schema.properties.identifier.oneOf[0].maxLength, 20);
  assert.match(edit.description, /conserva el actual/);
  assert.match(edit.description, /lo elimina/);
  assert.match(edit.responses[400].description, /DELEGATION_NAME_ALREADY_EXISTS/);
});
