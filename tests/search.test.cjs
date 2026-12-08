const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Op } = require("sequelize");
const { readSearch, withSearch, matchesSearch } = require("../src/infrastructure/helpers/list-search");

test("search is optional, trims whitespace and rejects non-text parameters", () => {
  assert.equal(readSearch(undefined), undefined);
  assert.equal(readSearch("   \t"), undefined);
  assert.equal(readSearch("  Juan   Pérez  "), "Juan   Pérez");
  const existing = { role: "paramedical" };
  for (const value of [undefined, "", "  "]) assert.equal(withSearch("User", value, existing), existing);
  for (const value of [[], ["a", "b"], {}, null, 1, true]) {
    assert.throws(() => readSearch(value), (error) => error.statusCode === 400 && error.message === "INVALID_SEARCH");
  }
});

test("SQL search requires every word, matches any defined field and escapes literal LIKE characters", () => {
  const conditions = { role: "paramedical" };
  const where = withSearch("User", "Juan Pérez", conditions);
  assert.equal(where[Op.and][0], conditions);
  assert.equal(where[Op.and].length, 3);
  const sql = where[Op.and][1].id[Op.in].val;
  assert.match(sql, /`r`.`name` COLLATE utf8mb4_unicode_ci LIKE/);
  assert.match(sql, /`r`.`lastname`.* OR `r`.`email`/);
  assert.match(sql, /%Juan%/);
  assert.match(where[Op.and][2].id[Op.in].val, /%Pérez%/);
  for (const [term, literal] of [["%", "%\\\\%%"], ["_", "%\\\\_%"], ["\\", "%\\\\\\\\%"]]) {
    assert.ok(withSearch("User", term)[Op.and][1].id[Op.in].val.includes(literal));
  }
  const injected = withSearch("User", "'OR'1'='1")[Op.and][1].id[Op.in].val;
  assert.ok(injected.includes("\\'OR\\'1\\'=\\'1"));
  assert.equal(matchesSearch("JUAN perez", ["Juan", "Pérez"]), true);
  assert.equal(matchesSearch("juan lopez", ["Juan", "Pérez"]), false);
  assert.equal(matchesSearch("%", ["anything"]), false);
});

test("log filter search retains its shape and filters entity/action pairs", () => {
  const { LogsService } = require("../src/presentation/services/logs.service");
  const service = new LogsService();
  const full = service.getFilters();
  assert.deepEqual(service.getFilters(" "), full);
  const first = full.categories[0];
  const action = first.actions[0];
  const result = service.getFilters(`${first.entity} ${action}`);
  assert.ok(result.categories.length > 0);
  for (const category of result.categories) {
    assert.ok(category.actions.length > 0);
    assert.ok(category.actions.every((value) => matchesSearch(`${first.entity} ${action}`, [category.entity, value])));
  }
  assert.deepEqual(service.getFilters("impossible-no-match-987654321"), { categories: [] });
});

test("all 20 list and catalog controllers forward normalized search without changing existing arguments", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const actor = { id, role: "paramedical", delegationId: id };
  const cases = [
    ["adm", "AdmController", "getAllUsers"],
    ["delegations", "DelegationsController", "getStates"],
    ["delegations", "DelegationsController", "getMunicipalities"],
    ["delegations", "DelegationsController", "getDelegations"],
    ["delegations", "DelegationsController", "getMembers"],
    ["guards", "GuardsController", "getGuards"],
    ["guards", "GuardsController", "getMyGuards"],
    ["guards", "GuardsController", "getMyChecklists"],
    ["ambulances", "AmbulancesController", "getAmbulances"],
    ["ambulances", "AmbulancesController", "getAmbSupplies"],
    ["ambulances", "AmbulancesController", "getAreas"],
    ["shifts", "ShiftsController", "getShifts"],
    ["supplies", "SuppliesController", "getSupplies"],
    ["supply-reports", "SupplyReportsController", "getReports"],
    ["questions", "QuestionsController", "getCategories"],
    ["questions", "QuestionsController", "getSubcategories"],
    ["questions", "QuestionsController", "getQuestions"],
    ["checklists", "ChecklistsController", "getAmbQuestions"],
    ["logs", "LogsController", "getLogs", "findAll"],
    ["logs", "LogsController", "getFilters"],
  ];
  assert.equal(cases.length, 20);
  for (const [file, className, method, serviceMethod = method] of cases) {
    const Controller = require(`../src/presentation/controllers/${file}.controller`)[className];
    let received, calls = 0;
    const service = { [serviceMethod]: (...args) => {
      calls++;received = args;
      const result = { success: true, data: [], total: 0 };
      return method === "getFilters" ? result : Promise.resolve(result);
    } };
    const controller = new Controller(service);
    const request = { user: actor, params: { id, stateId: "7" }, query: { search: "  Juan Perez  ", limit: "6", offset: "0" } };
    await new Promise((resolve, reject) => controller[method](request, { status() { return this; }, json: resolve }, reject));
    assert.equal(received.at(-1), "Juan Perez", method);
    assert.equal(calls, 1);
    let error;
    try { controller[method]({ ...request, query: { ...request.query, search: ["a", "b"] } }, {}, (failure) => { error = failure; }); }
    catch (failure) { error = failure; }
    assert.equal(error?.statusCode, 400, method);
    assert.equal(error?.message, "INVALID_SEARCH", method);
    assert.equal(calls, 1, `${method} must reject malformed search before reading`);
  }
});

test("Swagger documents search and errors on exactly the 20 existing endpoints", () => {
  const { swaggerSpec } = require("../src/docs/swagger");
  const { SEARCH_ENDPOINTS } = require("../src/docs/search.docs");
  assert.equal(Object.keys(SEARCH_ENDPOINTS).length, 20);
  let count = 0;
  for (const [path, methods] of Object.entries(swaggerSpec.paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      const params = operation.parameters?.filter((parameter) => parameter.name === "search") ?? [];
      if (!params.length) continue;
      count++;
      assert.equal(method, "get");
      assert.ok(Object.keys(SEARCH_ENDPOINTS).some((key) => key.replace(/\{[^}]+\}/g, "{}").replace(/\/$/, "") === path.replace(/\{[^}]+\}/g, "{}").replace(/\/$/, "")));
      assert.equal(params.length, 1);
      assert.equal(params[0].required, false);
      assert.match(params[0].description, /Todas las palabras/);
      assert.match(operation.responses[400].description, /INVALID_SEARCH/);
    }
  }
  assert.equal(count, 20);
});
