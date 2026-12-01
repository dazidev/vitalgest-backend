const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Op } = require("sequelize");
const expected = require("./fixtures/endpoint-permissions.json");
const { PermissionMiddleware } = require("../src/infrastructure/middlewares/permission.middleware");
const { DelegationScope } = require("../src/infrastructure/helpers/delegation-scope");
const { CustomError } = require("../src/application/errors/custom.error");

// Capture metadata without replacing the actual authorization behavior.
const allow = PermissionMiddleware.allow;
PermissionMiddleware.allow = (...roles) => Object.assign(allow(...roles), { allowedRoles: roles });
const routes = require("../src/presentation");
const mounts = {
  admRoutes: "adm", authRoutes: "auth", delegationsRoutes: "delegations",
  guardsRoutes: "guards", ambulancesRoutes: "ambulances", shiftRoutes: "shifts",
  checklistsRoutes: "checklists", suppliesRoutes: "supplies",
  supplyReportsRoutes: "supply-reports", userRoutes: "user", questionsRoutes: "questions", logsRoutes: "logs",
};
const roles = ["general_admin", "admin", "head_guard", "vehicle_operator", "paramedical"];

test("all 81 endpoints match the approved matrix, including the four reserved policies", () => {
  const found = new Set();
  for (const [exportName, mount] of Object.entries(mounts)) {
    for (const layer of routes[exportName].stack) {
      if (!layer.route) continue;
      const route = layer.route;
      for (const method of Object.keys(route.methods)) {
        const path = `/api/${mount}${route.path}`.replace(/\/$/, "").replace(/:[^/]+/g, ":id");
        const key = `${method.toUpperCase()} ${path}`;
        const policy = route.stack.find((entry) => entry.handle.allowedRoles)?.handle;
        found.add(key);
        if (mount === "auth") { assert.equal(policy, undefined); continue; }
        assert.ok(policy, `Missing policy: ${key}`);
        assert.deepEqual(policy.allowedRoles, expected[key], key);
        for (const role of roles) {
          let calls = 0, error;
          policy({ user: { role } }, {}, (e) => { calls++; error = e; });
          assert.equal(calls, 1, `${key} ${role}: exactly one next()`);
          assert.equal(error?.statusCode, expected[key].includes(role) ? undefined : 403, `${key} ${role}`);
        }
      }
    }
  }
  assert.equal(found.size, 81);
  for (const key of Object.keys(expected)) assert.ok(found.has(key), key);
});

test("higher rank does not grant checklist permissions", () => {
  const handler = allow("general_admin", "admin", "vehicle_operator");
  let error;
  handler({ user: { role: "head_guard" } }, {}, (e) => { error = e; });
  assert.equal(error.statusCode, 403);
  handler({}, {}, (e) => { error = e; });
  assert.equal(error.statusCode, 401);
});

test("scope combines role filters with territory and fails closed without a delegation", () => {
  const scope = new DelegationScope({ id: "u", role: "admin", delegationId: "d" });
  const conditions = scope.where("User", { role: "vehicle_operator" });
  assert.deepEqual(conditions[Op.and], [{ role: "vehicle_operator" }, { delegation_id: "d" }]);
  assert.deepEqual(scope.where("Delegation")[Op.and][1], { id: "d" });
  for (const resource of ["Shift", "Supply", "SupplyAmbulance", "ChecklistAmbulance", "ChecklistSupply", "SupplyReport", "SupplyReportItem"]) {
    assert.ok(scope.where(resource)[Op.and][1].id[Op.in]);
  }
  assert.throws(() => new DelegationScope({ role: "admin" }).where("User"), (e) => e === "DELEGATION_ACCESS_DENIED");
});

test("general administrators bypass visibility limits but not relationship consistency", () => {
  const scope = new DelegationScope({ role: "general_admin", delegationId: "a" });
  assert.deepEqual(scope.where("User", { id: "foreign" }), { id: "foreign" });
  assert.doesNotThrow(() => scope.assertDelegation("b"));
  assert.throws(() => DelegationScope.same("a", "b"), (e) => e === "DELEGATION_MISMATCH");
  assert.throws(() => DelegationScope.same("", ""), (e) => e === "DELEGATION_MISMATCH");
});

test("authorization errors retain the existing envelope and use HTTP 403", () => {
  for (const code of ["DELEGATION_ACCESS_DENIED", "DELEGATION_MISMATCH", "ADMIN_ROLE_RESTRICTED"]) {
    assert.equal(CustomError.from(code).statusCode, 403);
    assert.equal(CustomError.badRequest(code).message, code);
  }
  const error = new CustomError(403, "UNAUTHORIZED_RANK");
  assert.equal(CustomError.from(error), error);
});

test("Swagger documents the same 81 operations and their authorization failures", () => {
  const { swaggerSpec } = require("../src/docs/swagger");
  let count = 0;
  for (const [path, methods] of Object.entries(swaggerSpec.paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      if (!["get", "post", "put", "patch", "delete"].includes(method)) continue;
      count++;
      const key = `${method.toUpperCase()} ${path.replace(/\{[^}]+\}/g, ":id")}`;
      assert.ok(expected[key], key);
      if (path.startsWith("/api/auth/")) continue;
      assert.deepEqual(operation["x-allowed-roles"], expected[key], key);
      assert.ok(operation.responses["403"], key);
    }
  }
  assert.equal(count, 81);
});


test("ambulance supply pagination is documented and validates the same limits as pharmacy", async () => {
  const { swaggerSpec } = require("../src/docs/swagger");
  const operation = swaggerSpec.paths["/api/ambulances/supplies/{ambulanceId}"].get;
  const limit = operation.parameters.find((parameter) => parameter.name === "limit");
  const offset = operation.parameters.find((parameter) => parameter.name === "offset");
  assert.equal(limit.required, false);
  assert.equal(limit.schema.minimum, 1);
  assert.equal(offset.required, false);
  assert.equal(offset.schema.minimum, 0);
  assert.ok(operation.responses["200"].content["application/json"].schema.required.includes("total"));
  const { AmbulancesController } = require("../src/presentation/controllers/ambulances.controller");
  const id = "11111111-1111-4111-8111-111111111111";
  const actor = { id: "user", role: "admin", delegationId: "delegation" };
  const controller = new AmbulancesController({
    getAmbSupplies: async (user, ambulanceId, pagination) => {
      assert.equal(user, actor);
      assert.equal(ambulanceId, id);
      assert.equal(pagination.limit, 1);
      assert.equal(pagination.offset, 2);
      return { success: true, data: [], total: 2 };
    },
  });
  for (const [query, code] of [[{ limit: "0" }, "INVALID_LIMIT"], [{ offset: "-1" }, "INVALID_OFFSET"]]) {
    assert.throws(() => controller.getAmbSupplies({ params: { id }, query, user: actor }, {}, () => {}), (error) => error.statusCode === 400 && error.message === code);
  }
  const response = await new Promise((resolve, reject) => controller.getAmbSupplies(
    { params: { id }, query: { limit: "1", offset: "2" }, user: actor },
    { json: resolve }, reject,
  ));
  assert.deepEqual(response, { success: true, data: [], total: 2 });
});

test("signing a supply checklist creates a report only when shortages exist", async (t) => {
  const db = require("../src/infrastructure");
  const { ChecklistsService } = require("../src/presentation/services/checklists.service");
  const { LogsService } = require("../src/presentation/services/logs.service");
  const userId = "11111111-1111-4111-8111-111111111111";
  const checklistId = "22222222-2222-4222-8222-222222222222";
  const reportId = "33333333-3333-4333-8333-333333333333";
  const shortage = {
    id: "44444444-4444-4444-8444-444444444444",
    category: "Mascarilla", specification: "Adulto", measurement_unit: "unit",
    min_quantity: 3, reported_quantity: 1, required_quantity: 2, area_id: 1,
    area: { name: "Vías aéreas", section: "Gabinete 1", order: 1 },
  };

  for (const scenario of [
    { name: "without shortages", missing: [], existing: null, generated: false },
    { name: "with shortages", missing: [shortage], existing: null, generated: true },
    { name: "with an existing report", missing: [shortage], existing: { id: reportId }, generated: false },
  ]) {
    await t.test(scenario.name, async (t) => {
      let signed = false, committed = false, rolledBack = false, queriedShortages = false;
      const reports = [], items = [], logs = [];
      const tx = { LOCK: { UPDATE: "UPDATE" }, commit: async () => { committed = true; }, rollback: async () => { rolledBack = true; } };
      t.mock.method(db.sequelize, "transaction", async () => tx);
      t.mock.method(DelegationScope.prototype, "delegationOf", async () => "delegation");
      t.mock.method(db.ChecklistSupply, "findOne", async () => ({
        id: checklistId, shift_id: "shift", update: async () => { signed = true; },
      }));
      t.mock.method(db.Shift, "findOne", async () => ({ ambulance_id: "ambulance" }));
      t.mock.method(db.User, "findOne", async () => ({ id: userId, signature: null, delegation_id: "delegation" }));
      t.mock.method(db.SupplyReport, "findOne", async () => scenario.existing);
      t.mock.method(db.AnswerSupply, "findAll", async (options) => {
        queriedShortages = true;
        assert.equal(options.where.required_quantity[Op.gt], 0);
        return scenario.missing;
      });
      t.mock.method(db.SupplyReport, "create", async (values, options) => {
        assert.equal(options.transaction, tx);
        reports.push(values);
        return { id: reportId };
      });
      t.mock.method(db.SupplyReportItem, "bulkCreate", async (values, options) => {
        assert.equal(options.transaction, tx);
        items.push(...values);
      });
      t.mock.method(LogsService.prototype, "create", async (entry) => { logs.push(entry); });

      const response = await new ChecklistsService().signSupChecklist(
        { id: userId, role: "admin", delegationId: "delegation" },
        { id: checklistId, recipientId: userId, delivererId: userId }, userId,
      );
      assert.deepEqual(response, { success: true });
      assert.equal(signed, true);
      assert.equal(committed, true);
      assert.equal(rolledBack, false);
      assert.equal(reports.length, scenario.generated ? 1 : 0);
      assert.equal(items.length, scenario.generated ? 1 : 0);
      assert.equal(queriedShortages, !scenario.existing);
      assert.equal(logs.filter((entry) => entry.action === "CREATE_SUPPLY_REPORT").length, scenario.generated ? 1 : 0);
      assert.ok(logs.some((entry) => entry.action === "SIGN_SUPPLY_CHECKLIST" && entry.description.includes(`Reporte generado en esta operación: ${scenario.generated ? "Sí" : "No"}.`)));
      if (scenario.generated) assert.equal(items[0].checklist_answer_id, shortage.id);
    });
  }
});

test("current user endpoint uses only authentication and preserves the administrative response", async (t) => {
  const { UserController } = require("../src/presentation/controllers/user.controller");
  const { UserService } = require("../src/presentation/services/user.service");
  const { AdmService } = require("../src/presentation/services/adm.service");
  const { User, AuthMiddleware } = require("../src/infrastructure");
  const { ERROR_CODES } = require("../src/domain");
  assert.ok(routes.userRoutes.stack.some((layer) => layer.handle === AuthMiddleware.validateJWT));

  await t.test("all roles receive their own database row even with another supplied ID", async (t) => {
    const row = {
      id: "authenticated-user", name: "Ana", lastname: "López", email: "ana@example.com",
      status: true, role: "paramedical", signature: null, photo: null, phone: null,
      position: "Paramédico", delegation_id: "delegation", createdAt: new Date(), updatedAt: new Date(),
      password: "must-never-be-returned",
    };
    const lookup = t.mock.method(User, "findOne", async (options) => {
      assert.deepEqual(options.attributes, { exclude: ["password"] });
      assert.deepEqual(options.where, { id: row.id });
      return row;
    });
    const administrativeResponse = await new AdmService().getUserById(
      { id: row.id, role: "general_admin", delegationId: row.delegation_id }, row.id,
    );
    const controller = new UserController(new UserService());
    for (const role of roles) {
      const response = await new Promise((resolve, reject) => controller.getMe(
        { user: { id: row.id, role }, params: { id: "other" }, query: { id: "other" }, body: { id: "other" } },
        { status(code) { assert.equal(code, 200); return this; }, json: resolve }, reject,
      ));
      assert.deepEqual(response, administrativeResponse);
      assert.equal(response.data.id, row.id);
      assert.deepEqual(response.data.delegation, { id: row.delegation_id });
      assert.equal(Object.hasOwn(response.data, "password"), false);
    }
    assert.equal(lookup.mock.callCount(), roles.length + 1);
  });

  await t.test("missing authentication never invokes the service", () => {
    const controller = new UserController({ getMe() { assert.fail("unauthenticated lookup"); } });
    let failure;
    controller.getMe({ query: { id: "other" } }, {}, (error) => { failure = error; });
    assert.equal(failure.statusCode, 401);
  });

  await t.test("missing users and database failures use the existing error handling", async (t) => {
    const lookup = t.mock.method(User, "findOne", async () => null);
    const controller = new UserController(new UserService());
    let failure = await new Promise((resolve) => controller.getMe({ user: { id: "missing" } }, {}, resolve));
    assert.equal(failure.statusCode, 400);
    assert.equal(failure.message, ERROR_CODES.USER_NOT_FOUND);
    lookup.mock.mockImplementation(async () => { throw new Error("database failure"); });
    failure = await new Promise((resolve) => controller.getMe({ user: { id: "missing" } }, {}, resolve));
    assert.equal(failure.statusCode, 500);
    assert.equal(failure.message, ERROR_CODES.UNKNOWN_DB_ERROR);
  });

  const { swaggerSpec } = require("../src/docs/swagger");
  const operation = swaggerSpec.paths["/api/user/me"].get;
  assert.deepEqual(operation.tags, ["ENDPOINTS Gestión de usuarios"]);
  assert.equal(operation.summary, "Obtener mi información");
  assert.equal(operation.requestBody, undefined);
  assert.equal(operation.parameters?.length ?? 0, 0);
});

test("personal guard listings filter membership and territory before pagination", async (t) => {
  const { GuardsService } = require("../src/presentation/services/guards.service");
  const { Guard, sequelize } = require("../src/infrastructure");
  const actor = { id: "own-user", role: "head_guard", delegationId: "own-delegation" };
  const service = new GuardsService();
  const rows = [{ id: "own-guard" }];
  const lookup = t.mock.method(Guard, "findAndCountAll", async (options) => {
    const [membership, territory] = options.where[Op.and];
    assert.deepEqual(territory, { delegation_id: actor.delegationId });
    assert.deepEqual(membership[Op.or][0], { guard_chief: actor.id });
    const sql = membership[Op.or][1].id[Op.in].val;
    assert.ok(sql.includes(`s.paramedical_id=${sequelize.escape(actor.id)}`));
    assert.ok(sql.includes(`s.driver_id=${sequelize.escape(actor.id)}`));
    assert.equal(options.distinct, true);
    assert.deepEqual(options.order, [["createdAt", "DESC"], ["id", "ASC"]]);
    assert.equal(options.limit, 1);
    assert.equal(options.offset, 2);
    return { count: 3, rows };
  });
  assert.deepEqual(await service.getMyGuards(actor, { limit: 1, offset: 2 }), { success: true, data: rows, total: 3 });
  assert.equal(lookup.mock.callCount(), 1);
  // Even a general administrator is restricted to personal membership.
  lookup.mock.mockImplementation(async (options) => {
    assert.deepEqual(options.where[Op.or][0], { guard_chief: actor.id });
    assert.equal(options.limit, undefined);
    assert.equal(options.offset, undefined);
    return { count: 0, rows: [] };
  });
  assert.deepEqual(await service.getMyGuards({ ...actor, role: "general_admin" }, {}), { success: true, data: [], total: 0 });
});

test("personal checklist listings choose only the authenticated role and assigned shift", async (t) => {
  const { GuardsService } = require("../src/presentation/services/guards.service");
  const { ChecklistSupply, ChecklistAmbulance } = require("../src/infrastructure");
  const service = new GuardsService();
  for (const [role, model, ownerField] of [
    ["paramedical", ChecklistSupply, "paramedical_id"],
    ["vehicle_operator", ChecklistAmbulance, "driver_id"],
  ]) {
    await t.test(role, async (t) => {
      const actor = { id: "own-user", role, delegationId: "own-delegation" };
      const lookup = t.mock.method(model, "findAndCountAll", async (options) => {
        assert.ok(options.where[Op.and][1].id[Op.in].val.includes("own-delegation"));
        const shift = options.include.find((entry) => entry.as === "shift");
        assert.equal(shift.required, true);
        assert.deepEqual(shift.where, { [ownerField]: actor.id });
        assert.equal(options.limit, 2);
        assert.equal(options.offset, 1);
        assert.equal(options.distinct, true);
        assert.equal(options.attributes.includes("km"), role === "vehicle_operator");
        return { count: 5, rows: [{ id: "own-checklist" }] };
      });
      const other = t.mock.method(model === ChecklistSupply ? ChecklistAmbulance : ChecklistSupply, "findAndCountAll", () => assert.fail("wrong checklist type"));
      assert.deepEqual(await service.getMyChecklists(actor, { limit: 2, offset: 1 }), {
        success: true, data: [{ id: "own-checklist" }], total: 5,
      });
      assert.equal(other.mock.callCount(), 0);
      lookup.mock.mockImplementation(async (options) => {
        assert.equal(options.limit, undefined);
        assert.equal(options.offset, undefined);
        return { count: 0, rows: [] };
      });
      assert.deepEqual(await service.getMyChecklists(actor, {}), { success: true, data: [], total: 0 });
    });
  }
  for (const role of ["general_admin", "admin", "head_guard"]) {
    await assert.rejects(service.getMyChecklists({ id: "own-user", role }, {}), (error) => error === "UNAUTHORIZED_RANK");
  }
});

test("personal guard controllers ignore supplied identity, require authentication and validate pagination", async () => {
  const { GuardsController } = require("../src/presentation/controllers/guards.controller");
  const actor = { id: "own-user", role: "paramedical", delegationId: "own-delegation" };
  for (const method of ["getMyGuards", "getMyChecklists"]) {
    const controller = new GuardsController({ [method]: async (user, pagination) => {
      assert.equal(user, actor);
      assert.equal(pagination.limit, 2);
      assert.equal(pagination.offset, 1);
      return { success: true, data: [], total: 0 };
    } });
    let error;
    controller[method]({ query: {} }, {}, (err) => { error = err; });
    assert.equal(error.statusCode, 401);
    for (const [query, code] of [[{ limit: "0" }, "INVALID_LIMIT"], [{ offset: "-1" }, "INVALID_OFFSET"]]) {
      assert.throws(() => controller[method]({ user: actor, query }, {}, () => {}), (err) => err.statusCode === 400 && err.message === code);
    }
    const result = await new Promise((resolve, reject) => controller[method]({
      user: actor, query: { limit: "2", offset: "1", id: "other", role: "vehicle_operator" },
      body: { id: "other" }, params: { id: "other" },
    }, { json: resolve }, reject));
    assert.deepEqual(result, { success: true, data: [], total: 0 });
  }
  const { swaggerSpec } = require("../src/docs/swagger");
  for (const path of ["/api/guards/me", "/api/guards/me/checklists"]) {
    const operation = swaggerSpec.paths[path].get;
    assert.deepEqual(operation.tags, ["ENDPOINTS Gestión de guardias"]);
    assert.equal(operation.parameters.length, 2);
    assert.equal(operation.parameters[0].name, "limit");
    assert.equal(operation.parameters[0].schema.minimum, 1);
    assert.equal(operation.parameters[1].name, "offset");
    assert.equal(operation.parameters[1].schema.minimum, 0);
    assert.ok(operation.responses[200].content["application/json"].schema.required.includes("total"));
    assert.match(operation.description, /Solo el propio usuario/);
  }
});

test("personal list queries generate scoped SQL and distinct counts without database access", async (t) => {
  const { GuardsService } = require("../src/presentation/services/guards.service");
  const { sequelize } = require("../src/infrastructure");
  const queries = [];
  t.mock.method(sequelize, "query", async (sql, options) => {
    queries.push(sql);
    return options.plain ? { count: 0 } : [];
  });
  const service = new GuardsService();
  const actor = { id: "own-user", role: "paramedical", delegationId: "own-delegation" };
  for (const [method, user, table] of [
    ["getMyGuards", actor, "guards"],
    ["getMyChecklists", actor, "checklist_supplies"],
    ["getMyChecklists", { ...actor, role: "vehicle_operator" }, "checklist_ambulances"],
  ]) {
    queries.length = 0;
    assert.deepEqual(await service[method](user, { limit: 2, offset: 1 }), { success: true, data: [], total: 0 });
    assert.equal(queries.length, 2);
    for (const sql of queries) {
      assert.ok(sql.includes(`FROM \`${table}\``));
      assert.ok(sql.includes(sequelize.escape(actor.id)));
      assert.ok(sql.includes(sequelize.escape(actor.delegationId)));
      if (method === "getMyChecklists") {
        const where = sql.indexOf(" WHERE ");
        const join = sql.slice(sql.indexOf(" INNER JOIN "), where);
        assert.doesNotMatch(join, /\bSELECT\b/i, "TiDB JOIN conditions must not contain subqueries");
        assert.ok(sql.slice(where).includes(sequelize.escape(actor.delegationId)), "territory remains in the root WHERE");
      }
    }
    const count = queries.find((sql) => /count\(/i.test(sql));
    const page = queries.find((sql) => !/count\(/i.test(sql));
    assert.match(count, /count\(DISTINCT/i);
    assert.doesNotMatch(count, /LIMIT/);
    assert.match(page, /LIMIT 1, 2/);
  }
});

test("shift creation and ambulance changes require stocked ambulances at or above every minimum", async (t) => {
  const { ShiftsService } = require("../src/presentation/services/shifts.service");
  const { LogsService } = require("../src/presentation/services/logs.service");
  const { Ambulance, Guard, User, Shift, SupplyAmbulance, sequelize } = require("../src/infrastructure");
  const { ERROR_CODES } = require("../src/domain");
  const actor = { id: "11111111-1111-4111-8111-111111111111", role: "head_guard", delegationId: "delegation" };
  const base = { id: "22222222-2222-4222-8222-222222222222", name: "Turno nuevo", ambulanceId: "33333333-3333-4333-8333-333333333333", guardId: "44444444-4444-4444-8444-444444444444", paramedicalId: "55555555-5555-4555-8555-555555555555", driverId: "66666666-6666-4666-8666-666666666666" };
  const equal = [{ id: "a", avaible_quantity: 5, min_quantity: 5 }, { id: "b", avaible_quantity: 2, min_quantity: 2 }];
  const low = [equal[0], { id: "b", avaible_quantity: 1, min_quantity: 2 }];
  for (const scenario of [
    { name: "creation without supplies", method: "createShift", supplies: [], error: ERROR_CODES.AMBULANCE_WITHOUT_SUPPLIES },
    { name: "creation with one shortage among sufficient supplies", method: "createShift", supplies: low, error: ERROR_CODES.AMBULANCE_SUPPLIES_BELOW_MINIMUM },
    { name: "creation with zero available stock", method: "createShift", supplies: [{ avaible_quantity: 0, min_quantity: 1 }], error: ERROR_CODES.AMBULANCE_SUPPLIES_BELOW_MINIMUM },
    { name: "creation exactly at all minimums", method: "createShift", supplies: equal },
    { name: "creation above minimums", method: "createShift", supplies: [{ avaible_quantity: 10, min_quantity: 2 }] },
    { name: "changing ambulance without supplies", method: "editShift", supplies: [], error: ERROR_CODES.AMBULANCE_WITHOUT_SUPPLIES },
    { name: "changing ambulance with a shortage", method: "editShift", supplies: low, error: ERROR_CODES.AMBULANCE_SUPPLIES_BELOW_MINIMUM },
    { name: "changing ambulance exactly at minimums", method: "editShift", supplies: equal },
    { name: "editing other fields with the same ambulance skips stock validation", method: "editShift", supplies: [], sameAmbulance: true },
    { name: "unchanged shift skips stock validation", method: "editShift", supplies: [], sameAmbulance: true, unchanged: true },
    { name: "existing checklist restriction remains enforced", method: "editShift", supplies: equal, checklistConflict: true, error: "DELEGATION_MISMATCH" },
  ]) {
    await t.test(scenario.name, async (t) => {
      const tx = { LOCK: { UPDATE: "UPDATE" }, commit: t.mock.fn(async () => {}), rollback: t.mock.fn(async () => {}) };
      t.mock.method(sequelize, "transaction", async () => tx);
      const links = t.mock.method(DelegationScope.prototype, "assertShiftLinks", async () => {});
      const checklist = t.mock.method(DelegationScope.prototype, "assertShiftChecklist", async () => {
        if (scenario.checklistConflict) throw "DELEGATION_MISMATCH";
      });
      t.mock.method(DelegationScope.prototype, "delegationOf", async () => actor.delegationId);
      t.mock.method(Ambulance, "findOne", async () => ({ id: base.ambulanceId, number: "AMB-01", km: 1000 }));
      t.mock.method(Guard, "findOne", async () => ({ id: base.guardId }));
      t.mock.method(User, "findOne", async () => ({ id: "assigned-user" }));
      const stock = t.mock.method(SupplyAmbulance, "findAll", async (options) => {
        assert.equal(options.transaction, tx);
        assert.equal(options.lock, tx.LOCK.UPDATE);
        assert.deepEqual(options.where[Op.and][0], { ambulance_id: base.ambulanceId });
        assert.ok(options.where[Op.and][1].id[Op.in].val.includes(actor.delegationId));
        return scenario.supplies;
      });
      const inventoryUpdate = t.mock.method(SupplyAmbulance, "update", () => assert.fail("stock must not be changed"));
      const update = t.mock.fn(async () => {});
      t.mock.method(Shift, "findOne", async () => ({
        id: base.id, name: scenario.unchanged ? base.name : "Previous name",
        ambulance_id: scenario.sameAmbulance ? base.ambulanceId : "old-ambulance",
        guard_id: base.guardId, paramedical_id: base.paramedicalId, driver_id: base.driverId, update,
      }));
      const timestamp = new Date("2026-11-30T00:00:00Z");
      const create = t.mock.method(Shift, "create", async (values, options) => {
        assert.equal(options.transaction, tx);
        return { id: base.id, ...values, get: () => timestamp };
      });
      const logs = t.mock.method(LogsService.prototype, "create", async () => {});
      const service = new ShiftsService();
      if (scenario.error) {
        await assert.rejects(service[scenario.method](actor, base, actor.id), (error) => error === scenario.error);
        assert.equal(tx.rollback.mock.callCount(), 1);
        assert.equal(tx.commit.mock.callCount(), 0);
        assert.equal(create.mock.callCount(), 0);
        assert.equal(update.mock.callCount(), 0);
        assert.equal(logs.mock.callCount(), 0);
      } else {
        const response = await service[scenario.method](actor, base, actor.id);
        if (scenario.method === "createShift") {
          assert.deepEqual(response, {
            success: true,
            data: { id: base.id, name: "Turno AMB-01", ambulance: { id: base.ambulanceId, km: 1000 }, guard: { id: base.guardId },
              paramedical: { id: base.paramedicalId }, driver: { id: base.driverId }, createdAt: timestamp, updatedAt: timestamp },
          });
          assert.equal(create.mock.callCount(), 1);
        } else {
          assert.deepEqual(response, { success: true });
          assert.equal(update.mock.callCount(), scenario.unchanged ? 0 : 1);
        }
        assert.equal(tx.commit.mock.callCount(), 1);
        assert.equal(tx.rollback.mock.callCount(), 0);
      }
      assert.equal(links.mock.callCount(), 1);
      assert.equal(checklist.mock.callCount(), scenario.method === "editShift" ? 1 : 0);
      assert.equal(stock.mock.callCount(), scenario.sameAmbulance || scenario.checklistConflict ? 0 : 1);
      assert.equal(inventoryUpdate.mock.callCount(), 0);
    });
  }
});

test("shift stock errors retain HTTP 400 and are documented for creation and edits", async () => {
  const { ShiftsController } = require("../src/presentation/controllers/shifts.controller");
  const { swaggerSpec } = require("../src/docs/swagger");
  const id = "11111111-1111-4111-8111-111111111111";
  for (const [path, verb, method] of [["/api/shifts/create", "post", "createShift"], ["/api/shifts/edit/{id}", "put", "editShift"]]) {
    const operation = swaggerSpec.paths[path][verb];
    for (const error of ["AMBULANCE_WITHOUT_SUPPLIES", "AMBULANCE_SUPPLIES_BELOW_MINIMUM"]) {
      const controller = new ShiftsController({ [method]: async () => { throw error; } });
      const failure = await new Promise((resolve) => controller[method]({
        user: { id }, params: { id }, body: { name: "Turno", ambulanceId: id, guardId: id, paramedicalId: id, driverId: id },
      }, {}, resolve));
      assert.equal(failure.statusCode, 400);
      assert.equal(failure.message, error);
      assert.ok(operation.responses[400].description.includes(error));
      assert.ok(Object.values(operation.responses[400].content["application/json"].examples).some((example) => example.value.error === error));
    }
  }
});

test("supply checklist writes distinguish missing checklists, access and signer consistency before mutations", async (t) => {
  const { ChecklistsService } = require("../src/presentation/services/checklists.service");
  const { sequelize, ChecklistSupply, Shift, User, SupplyAmbulance, AnswerSupply } = require("../src/infrastructure");
  const id = "22222222-2222-4222-8222-222222222222";
  const userId = "11111111-1111-4111-8111-111111111111";
  const recipientId = "33333333-3333-4333-8333-333333333333";
  for (const scenario of [
    { method: "signSupChecklist", missing: true, error: "CHECKLIST_SUPPLY_NOT_FOUND", status: 404 },
    { method: "putSupAnswers", missing: true, error: "CHECKLIST_SUPPLY_NOT_FOUND", status: 404 },
    { method: "signSupChecklist", foreign: true, error: "DELEGATION_ACCESS_DENIED", status: 403 },
    { method: "putSupAnswers", foreign: true, error: "DELEGATION_ACCESS_DENIED", status: 403 },
    { method: "signSupChecklist", missingDeliverer: true, error: "INVALID_DELIVERER_ID", status: 400 },
    { method: "signSupChecklist", missingRecipient: true, error: "INVALID_RECIPIENT_ID", status: 400 },
    { method: "signSupChecklist", foreignDeliverer: true, error: "DELEGATION_MISMATCH", status: 403 },
    { method: "signSupChecklist", foreignRecipient: true, error: "DELEGATION_MISMATCH", status: 403 },
  ]) {
    await t.test(`${scenario.method}: ${scenario.error} ${JSON.stringify(scenario)}`, async (t) => {
      const tx = { LOCK: { UPDATE: "UPDATE" }, commit: t.mock.fn(async () => {}), rollback: t.mock.fn(async () => {}) };
      t.mock.method(sequelize, "transaction", async () => tx);
      const update = t.mock.fn(async () => assert.fail("must not sign rejected checklist"));
      t.mock.method(ChecklistSupply, "findOne", async (options) => {
        assert.deepEqual(options.where, { id });
        assert.equal(options.transaction, tx);
        return scenario.missing ? null : { id, shift_id: "shift", update };
      });
      const access = t.mock.method(DelegationScope.prototype, "delegationOf", async (resource, checklistId) => {
        assert.equal(resource, "ChecklistSupply");
        assert.equal(checklistId, id);
        if (scenario.foreign) throw "DELEGATION_ACCESS_DENIED";
        return "own";
      });
      t.mock.method(Shift, "findOne", async () => ({ ambulance_id: "ambulance" }));
      const users = t.mock.method(User, "findOne", async (options) => {
        assert.ok(options.attributes.includes("delegation_id"));
        const deliverer = options.where.id === userId;
        if ((deliverer && scenario.missingDeliverer) || (!deliverer && scenario.missingRecipient)) return null;
        return { id: options.where.id, signature: null, delegation_id: (deliverer ? scenario.foreignDeliverer : scenario.foreignRecipient) ? "foreign" : "own" };
      });
      const stock = t.mock.method(SupplyAmbulance, "findOne", () => assert.fail("must not query or change inventory"));
      const answers = t.mock.method(AnswerSupply, "create", () => assert.fail("must not create answers"));
      const input = scenario.method === "signSupChecklist"
        ? { id, delivererId: userId, recipientId }
        : { checklistId: id, answers: [{ supplyId: "supply", reportedQuantity: 1 }] };
      await assert.rejects(new ChecklistsService()[scenario.method]({ id: userId, role: "paramedical", delegationId: "own" }, input, userId), (failure) => {
        const error = CustomError.from(failure);
        assert.equal(error.message, scenario.error);
        assert.equal(error.statusCode, scenario.status);
        return true;
      });
      assert.equal(access.mock.callCount(), scenario.missing ? 0 : 1);
      if (scenario.missing || scenario.foreign) assert.equal(users.mock.callCount(), 0);
      assert.equal(update.mock.callCount(), 0);
      assert.equal(stock.mock.callCount(), 0);
      assert.equal(answers.mock.callCount(), 0);
      assert.equal(tx.commit.mock.callCount(), 0);
      assert.equal(tx.rollback.mock.callCount(), 1);
    });
  }
});

test("supply checklist controllers retain the error envelope and Swagger publishes precise HTTP statuses", async () => {
  const { ChecklistsController } = require("../src/presentation/controllers/checklists.controller");
  const { errorHandler } = require("../src/infrastructure/middlewares/error.middleware");
  const { swaggerSpec } = require("../src/docs/swagger");
  const id = "22222222-2222-4222-8222-222222222222";
  for (const [path, method] of [["/api/checklists/supply/{id}/sign", "signSupChecklist"], ["/api/checklists/supply/answers/{id}", "putSupAnswers"]]) {
    for (const [failure, status, code] of [
      [CustomError.notFound("CHECKLIST_SUPPLY_NOT_FOUND"), 404, "CHECKLIST_SUPPLY_NOT_FOUND"],
      ["DELEGATION_ACCESS_DENIED", 403, "DELEGATION_ACCESS_DENIED"],
    ]) {
      const controller = new ChecklistsController({ [method]: async () => { throw failure; } });
      const error = await new Promise((resolve) => controller[method]({
        user: { id }, params: { id }, body: { recipientId: id, delivererId: id, notes: "", answers: [{ supplyId: id, reportedQuantity: 0 }] },
      }, {}, resolve));
      let receivedStatus, envelope;
      errorHandler(error, {}, { status(value) { receivedStatus = value; return this; }, json(value) { envelope = value; } }, () => {});
      assert.equal(receivedStatus, status);
      assert.deepEqual(envelope, { success: false, error: code });
    }
    const operation = swaggerSpec.paths[path].put;
    assert.match(operation.responses[404].description, /CHECKLIST_SUPPLY_NOT_FOUND/);
    assert.match(operation.responses[403].description, /DELEGATION_ACCESS_DENIED/);
    assert.equal(operation.responses[403].content["application/json"].examples.otherDelegation.value.error, "DELEGATION_ACCESS_DENIED");
    assert.match(operation.description, /ID del turno|no al turno/);
  }
  const sign = swaggerSpec.paths["/api/checklists/supply/{id}/sign"].put;
  assert.match(sign.responses[403].description, /DELEGATION_MISMATCH/);
  assert.match(sign.responses[400].description, /INVALID_DELIVERER_ID/);
  assert.match(sign.responses[400].description, /INVALID_RECIPIENT_ID/);
});

test("valid supply answers retain inventory updates, calculated shortages and success response", async (t) => {
  const { ChecklistsService } = require("../src/presentation/services/checklists.service");
  const { LogsService } = require("../src/presentation/services/logs.service");
  const { sequelize, ChecklistSupply, Shift, SupplyAmbulance, AnswerSupply } = require("../src/infrastructure");
  const userId = "11111111-1111-4111-8111-111111111111";
  const checklistId = "22222222-2222-4222-8222-222222222222";
  const tx = { LOCK: { UPDATE: "UPDATE" }, commit: t.mock.fn(async () => {}), rollback: t.mock.fn(async () => {}) };
  t.mock.method(sequelize, "transaction", async () => tx);
  t.mock.method(ChecklistSupply, "findOne", async () => ({ id: checklistId, shift_id: "shift" }));
  t.mock.method(DelegationScope.prototype, "delegationOf", async () => "own");
  t.mock.method(Shift, "findOne", async () => ({ ambulance_id: "ambulance" }));
  const update = t.mock.fn(async (values, options) => {
    assert.deepEqual(values, { avaible_quantity: 2 });
    assert.equal(options.transaction, tx);
  });
  t.mock.method(SupplyAmbulance, "findOne", async () => ({ id: "supply", min_quantity: 3, avaible_quantity: 5, category: "Gasa", area_id: 1, update }));
  const answer = t.mock.method(AnswerSupply, "create", async (values, options) => {
    assert.equal(values.checklist_id, checklistId);
    assert.equal(values.reported_quantity, 2);
    assert.equal(values.required_quantity, 1);
    assert.equal(options.transaction, tx);
  });
  t.mock.method(LogsService.prototype, "create", async () => {});
  assert.deepEqual(await new ChecklistsService().putSupAnswers(
    { id: userId, role: "paramedical", delegationId: "own" },
    { checklistId, answers: [{ supplyId: "supply", reportedQuantity: 2 }] }, userId,
  ), { success: true });
  assert.equal(update.mock.callCount(), 1);
  assert.equal(answer.mock.callCount(), 1);
  assert.equal(tx.commit.mock.callCount(), 1);
  assert.equal(tx.rollback.mock.callCount(), 0);
});

test("ambulance mileage is mandatory and accepts only nonnegative integers", async () => {
  const { AmbulanceEntityDto } = require("../src/application/dtos/ambulance-entity.dto");
  const { Ambulance } = require("../src/infrastructure");
  const base = { number: "KM-TEST", brand: "Toyota", model: "2026", delegationId: "11111111-1111-4111-8111-111111111111" };
  for (const km of [undefined, null, ""]) assert.equal(AmbulanceEntityDto.create({ ...base, km })[0], "MISSING_KM");
  for (const km of [-1, "-1", 1.5, "1.5", "abc", " ", false, [], {}, Infinity, NaN, 4294967296]) {
    assert.equal(AmbulanceEntityDto.create({ ...base, km })[0], "INVALID_KM");
  }
  for (const km of [0, 1000, "1000", 4294967295]) {
    const [error, dto] = AmbulanceEntityDto.create({ ...base, km });
    assert.equal(error, undefined);
    assert.equal(dto.km, Number(km));
  }
  const record = { number: base.number, brand: base.brand, model: base.model, delegation_id: base.delegationId };
  await assert.rejects(Ambulance.build({ ...record, km: -1 }).validate());
  await assert.rejects(Ambulance.build(record).validate());
  await Ambulance.build({ ...record, km: 0 }).validate();
});

test("ambulance mileage migration fills existing rows once and requires unsigned mileage without a default", async () => {
  const migration = require("../src/infrastructure/models/store/sequelize/client/migrations/20261201000000-add-ambulance-km.js");
  const Sequelize = require("sequelize");
  const rows = [{ id: "a" }, { id: "b" }];
  const columns = {};
  let added = 0;
  const queryInterface = {
    describeTable: async () => columns,
    addColumn: async (table, name, definition) => {
      assert.equal(table, "ambulances");assert.equal(name, "km");added++;
      assert.equal(definition.allowNull, true);columns[name] = definition;
      for (const row of rows) row.km = null;
    },
    bulkUpdate: async (table, values, where) => {
      assert.equal(table, "ambulances");assert.deepEqual(where, { km: null });
      for (const row of rows) if (row.km === null) row.km = values.km;
    },
    changeColumn: async (table, name, definition) => {
      assert.equal(table, "ambulances");assert.equal(name, "km");
      assert.equal(definition.allowNull, false);
      assert.equal(definition.defaultValue, undefined);
      assert.match(definition.type.toSql(), /UNSIGNED/);
    },
  };
  await migration.up(queryInterface, Sequelize);
  assert.deepEqual(rows.map((row) => row.km), [1000, 1000]);
  rows[0].km = 2000;rows[1].km = 0;
  await migration.up(queryInterface, Sequelize);
  assert.equal(added, 1);
  assert.deepEqual(rows.map((row) => row.km), [2000, 0]);
});

test("ambulance creation persists mileage and returns it in creation, detail and paginated lists", async (t) => {
  const { AmbulancesService } = require("../src/presentation/services/ambulance.service");
  const { LogsService } = require("../src/presentation/services/logs.service");
  const { AmbulanceEntityDto } = require("../src/application/dtos/ambulance-entity.dto");
  const { Ambulance, Delegation, sequelize } = require("../src/infrastructure");
  const id = "22222222-2222-4222-8222-222222222222";
  const delegation = { id: "33333333-3333-4333-8333-333333333333", name: "Delegación" };
  const actor = { id: "11111111-1111-4111-8111-111111111111", role: "admin", delegationId: delegation.id };
  const tx = { commit: t.mock.fn(async () => {}), rollback: t.mock.fn(async () => {}) };
  t.mock.method(sequelize, "transaction", async () => tx);
  t.mock.method(Delegation, "findOne", async () => delegation);
  const lookup = t.mock.method(Ambulance, "findOne", async () => null);
  let row;
  t.mock.method(Ambulance, "create", async (values) => {
    assert.equal(values.km, 12345);
    row = { id, ...values, delegation };
    return row;
  });
  t.mock.method(LogsService.prototype, "create", async () => {});
  const [, dto] = AmbulanceEntityDto.create({ number: "KM-TEST", brand: "Toyota", model: "2026", delegationId: delegation.id, km: 12345 });
  const service = new AmbulancesService();
  const created = await service.createAmbulance(actor, dto, actor.id);
  assert.equal(created.data.km, 12345);
  assert.equal(tx.commit.mock.callCount(), 1);
  lookup.mock.mockImplementation(async () => row);
  t.mock.method(Ambulance, "findAndCountAll", async () => ({ count: 1, rows: [row] }));
  assert.equal((await service.getOneAmbulance(actor, id)).data.km, 12345);
  const many = await service.getAmbulances(actor, { limit: 6, offset: 0 });
  assert.equal(many.data[0].km, 12345);assert.equal(many.total, 1);
});

test("Swagger documents mandatory nonnegative ambulance mileage", () => {
  const { swaggerSpec } = require("../src/docs/swagger");
  const operation = swaggerSpec.paths["/api/ambulances/create"].post;
  const schema = operation.requestBody.content["application/json"].schema;
  assert.ok(schema.required.includes("km"));
  assert.equal(schema.properties.km.minimum, 0);
  assert.equal(schema.properties.km.type, "integer");
  assert.match(operation.responses[400].description, /MISSING_KM/);
  assert.match(operation.responses[400].description, /INVALID_KM/);
});

test("related ambulance objects expose current mileage without altering historical checklist mileage", async (t) => {
  const { GuardsService } = require("../src/presentation/services/guards.service");
  const { ShiftsService } = require("../src/presentation/services/shifts.service");
  const { ChecklistsService } = require("../src/presentation/services/checklists.service");
  const { SupplyReportsService } = require("../src/presentation/services/supply-reports.service");
  const { Guard, Shift, ChecklistSupply, ChecklistAmbulance, SupplyReport } = require("../src/infrastructure");
  const actor = { id: "user", role: "paramedical", delegationId: "delegation" };
  const ambulance = { id: "ambulance", number: "AMB-01", km: 2300 };
  const timestamp = new Date();
  const shift = { id: "shift", ambulance, get: () => timestamp };
  const checklist = { id: "checklist", km: 42, ambulance, shift, get: () => [], toJSON() { return { id: this.id, km: this.km, ambulance, shift }; } };
  const report = { id: "report", ambulance, get: (field) => field === "items" ? [] : timestamp };
  const checkProjection = (options) => {
    let found = 0;
    const walk = (includes = []) => {
      for (const include of includes) {
        if (include.as === "ambulance") { assert.ok(include.attributes.includes("km")); found++; }
        walk(include.include);
      }
    };
    walk(options.include);assert.ok(found > 0);
  };
  t.mock.method(Guard, "findAndCountAll", async (options) => { checkProjection(options); return { count: 1, rows: [{ id: "guard", shifts: [shift] }] }; });
  t.mock.method(Shift, "findAndCountAll", async (options) => { checkProjection(options); return { count: 1, rows: [shift] }; });
  t.mock.method(Shift, "findOne", async (options) => { checkProjection(options); return shift; });
  for (const model of [ChecklistSupply, ChecklistAmbulance]) {
    t.mock.method(model, "findAndCountAll", async (options) => { checkProjection(options); return { count: 1, rows: [checklist] }; });
    t.mock.method(model, "findOne", async (options) => { checkProjection(options); return checklist; });
  }
  t.mock.method(SupplyReport, "findAndCountAll", async (options) => { checkProjection(options); return { count: 1, rows: [report] }; });
  t.mock.method(SupplyReport, "findOne", async (options) => { checkProjection(options); return report; });
  const guards = new GuardsService();
  for (const method of ["getGuards", "getMyGuards"]) assert.equal((await guards[method](actor, {})).data[0].shifts[0].ambulance.km, 2300);
  for (const role of ["paramedical", "vehicle_operator"]) {
    const response = await guards.getMyChecklists({ ...actor, role }, {});
    assert.equal(response.data[0].shift.ambulance.km, 2300);
    assert.equal(response.data[0].km, 42);
  }
  const shifts = new ShiftsService();
  assert.equal((await shifts.getShifts(actor, "guard", {})).data[0].ambulance.km, 2300);
  assert.equal((await shifts.getOneShift(actor, "shift")).data.ambulance.km, 2300);
  const checklists = new ChecklistsService();
  for (const method of ["getSupChecklist", "getAmbChecklist"]) {
    const response = await checklists[method](actor, "checklist");
    assert.equal(response.data.ambulance.km, 2300);
    assert.equal(response.data.km, 42);
  }
  const reports = new SupplyReportsService();
  assert.equal((await reports.getReports(actor, {})).data[0].ambulance.km, 2300);
  assert.equal((await reports.getReport(actor, "report")).data.ambulance.km, 2300);
});

test("Swagger includes ambulance mileage in related schemas and examples", () => {
  const { swaggerSpec } = require("../src/docs/swagger");
  assert.equal(swaggerSpec.components.schemas.ChecklistAmbulanceDetail.properties.ambulance.properties.km.minimum, 0);
  const personal = swaggerSpec.paths["/api/guards/me/checklists"].get.responses[200].content["application/json"].schema.properties.data.items;
  assert.equal(personal.properties.shift.properties.ambulance.properties.km.minimum, 0);
  let seen = 0;
  const walk = (value) => {
    if (!value || typeof value !== "object") return;
    if (value.ambulance && typeof value.ambulance === "object") {
      assert.equal(typeof value.ambulance.km, "number");seen++;
    }
    for (const child of Object.values(value)) walk(child);
  };
  for (const [path, methods] of Object.entries(swaggerSpec.paths)) {
    if (!/^\/api\/(guards|shifts|checklists|supply-reports)(\/|$)/.test(path)) continue;
    for (const operation of Object.values(methods)) {
      const content = operation.responses?.[200]?.content?.["application/json"] ?? operation.responses?.[201]?.content?.["application/json"];
      if (content?.example) walk(content.example);
      if (content?.examples) for (const example of Object.values(content.examples)) walk(example.value);
    }
  }
  assert.ok(seen >= 10);
});

test("ambulance checklist creation requires strictly increasing mileage and writes atomically", async (t) => {
  const { ChecklistsService } = require("../src/presentation/services/checklists.service");
  const { LogsService } = require("../src/presentation/services/logs.service");
  const { sequelize, Ambulance, Shift, ChecklistAmbulance } = require("../src/infrastructure");
  const actor = { id: "11111111-1111-4111-8111-111111111111", role: "vehicle_operator", delegationId: "delegation" };
  const ambulanceId = "22222222-2222-4222-8222-222222222222";
  const shiftId = "33333333-3333-4333-8333-333333333333";
  const checklistId = "44444444-4444-4444-8444-444444444444";
  for (const scenario of [
    { km: 999, error: "KM_NOT_GREATER_THAN_CURRENT" },
    { km: 1000, error: "KM_NOT_GREATER_THAN_CURRENT" },
    { km: 1001 }, { km: 1200 },
    { km: 1001, duplicate: true, error: "CHECKLIST_ALREADY_EXISTS" },
    { km: 1001, fail: "checklist", error: "INSERT_FAILED" },
    { km: 1001, fail: "ambulance", error: "INSERT_FAILED" },
    { km: 1001, fail: "log", error: "INSERT_FAILED" },
  ]) {
    await t.test(JSON.stringify(scenario), async (t) => {
      const tx = { LOCK: { UPDATE: "UPDATE" }, commit: t.mock.fn(async () => {}), rollback: t.mock.fn(async () => {}) };
      t.mock.method(sequelize, "transaction", async () => tx);
      t.mock.method(DelegationScope.prototype, "delegationOf", async () => actor.delegationId);
      t.mock.method(Shift, "findOne", async () => ({ id: shiftId, ambulance_id: ambulanceId }));
      const update = t.mock.fn(async (values, options) => {
        assert.deepEqual(values, { km: scenario.km });assert.equal(options.transaction, tx);
        if (scenario.fail === "ambulance") throw new Error("update failed");
      });
      t.mock.method(Ambulance, "findOne", async (options) => {
        assert.equal(options.lock, tx.LOCK.UPDATE);assert.equal(options.transaction, tx);
        return { id: ambulanceId, number: "AMB-01", km: 1000, update };
      });
      t.mock.method(ChecklistAmbulance, "findOne", async () => scenario.duplicate ? { id: checklistId } : null);
      const create = t.mock.method(ChecklistAmbulance, "create", async (values, options) => {
        assert.equal(values.km, scenario.km);assert.equal(options.transaction, tx);
        if (scenario.fail === "checklist") throw new Error("create failed");
        return { id: checklistId, ...values };
      });
      const log = t.mock.method(LogsService.prototype, "create", async (entry, transaction) => {
        assert.equal(transaction, tx);assert.ok(entry.description.includes(`1000 -> ${scenario.km}`));
        if (scenario.fail === "log") throw new Error("log failed");
      });
      const operation = new ChecklistsService().createAmbChecklist(actor, { ambulanceId, shiftId, km: scenario.km }, actor.id);
      if (scenario.error) {
        await assert.rejects(operation, (error) => error === scenario.error);
        assert.equal(tx.rollback.mock.callCount(), 1);assert.equal(tx.commit.mock.callCount(), 0);
        if (scenario.km <= 1000 || scenario.duplicate) {
          assert.equal(create.mock.callCount(), 0);assert.equal(update.mock.callCount(), 0);assert.equal(log.mock.callCount(), 0);
        }
        if (scenario.fail === "checklist") assert.equal(update.mock.callCount(), 0);
      } else {
        const result = await operation;
        assert.equal(result.success, true);assert.equal(result.data.km, scenario.km);
        assert.equal(create.mock.callCount(), 1);assert.equal(update.mock.callCount(), 1);
        assert.equal(tx.commit.mock.callCount(), 1);assert.equal(tx.rollback.mock.callCount(), 0);
      }
    });
  }
});

test("concurrent ambulance checklists recheck the committed mileage after acquiring the row lock", async (t) => {
  const { ChecklistsService } = require("../src/presentation/services/checklists.service");
  const { LogsService } = require("../src/presentation/services/logs.service");
  const { sequelize, Ambulance, Shift, ChecklistAmbulance } = require("../src/infrastructure");
  const actor = { id: "11111111-1111-4111-8111-111111111111", role: "general_admin", delegationId: "delegation" };
  const ambulanceId = "22222222-2222-4222-8222-222222222222";
  let currentKm = 1000, lock = Promise.resolve();
  const saved = [];
  t.mock.method(sequelize, "transaction", async () => {
    const tx = { LOCK: { UPDATE: "UPDATE" }, release: () => {}, pending: null };
    tx.commit = async () => { currentKm = tx.nextKm; saved.push(tx.pending); tx.release(); };
    tx.rollback = async () => { tx.release(); };
    return tx;
  });
  t.mock.method(DelegationScope.prototype, "delegationOf", async () => actor.delegationId);
  t.mock.method(Shift, "findOne", async (options) => ({ id: options.where.id, ambulance_id: ambulanceId }));
  t.mock.method(Ambulance, "findOne", async (options) => {
    assert.equal(options.lock, options.transaction.LOCK.UPDATE);
    const previous = lock;
    lock = new Promise((resolve) => { options.transaction.release = resolve; });
    await previous;
    return { id: ambulanceId, number: "AMB-01", km: currentKm,
      update: async (values, { transaction }) => { transaction.nextKm = values.km; },
    };
  });
  t.mock.method(ChecklistAmbulance, "findOne", async () => null);
  t.mock.method(ChecklistAmbulance, "create", async (values, { transaction }) => {
    const row = { id: "44444444-4444-4444-8444-444444444444", ...values };
    transaction.pending = row;return row;
  });
  t.mock.method(LogsService.prototype, "create", async () => {});
  const service = new ChecklistsService();
  const outcomes = await Promise.allSettled([
    service.createAmbChecklist(actor, { ambulanceId, shiftId: "33333333-3333-4333-8333-333333333333", km: 1050 }, actor.id),
    service.createAmbChecklist(actor, { ambulanceId, shiftId: "55555555-5555-4555-8555-555555555555", km: 1050 }, actor.id),
  ]);
  assert.equal(outcomes.filter((outcome) => outcome.status === "fulfilled").length, 1);
  assert.equal(outcomes.find((outcome) => outcome.status === "rejected").reason, "KM_NOT_GREATER_THAN_CURRENT");
  assert.equal(currentKm, 1050);assert.equal(saved.length, 1);assert.equal(saved[0].km, 1050);
});

test("ambulance checklist DTO and Swagger reject invalid readings and describe mileage synchronization", () => {
  const { CheckListAmbulanceEntityDto } = require("../src/application/dtos/checklist-ambulance-entity.dto");
  const id = "11111111-1111-4111-8111-111111111111";
  for (const km of [-1, 0, 1.5, "1.5", "abc", true, [], {}, Infinity, NaN, 4294967296]) {
    assert.equal(CheckListAmbulanceEntityDto.create({ ambulanceId: id, shiftId: id, km })[0], "INVALID_KM");
  }
  for (const km of [1, 1050, "1050", 4294967295]) assert.equal(CheckListAmbulanceEntityDto.create({ ambulanceId: id, shiftId: id, km })[0], undefined);
  const { swaggerSpec } = require("../src/docs/swagger");
  const operation = swaggerSpec.paths["/api/checklists/ambulance/create"].post;
  assert.equal(operation.requestBody.content["application/json"].schema.properties.km.minimum, 1);
  assert.match(operation.description, /misma transacción/);
  assert.match(operation.responses[400].description, /KM_NOT_GREATER_THAN_CURRENT/);
  assert.equal(operation.responses[400].content["application/json"].examples.mileageNotIncreased.value.error, "KM_NOT_GREATER_THAN_CURRENT");
});
