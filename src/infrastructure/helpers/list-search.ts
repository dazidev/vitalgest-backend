import { literal, Op, WhereOptions } from "sequelize";
import { sequelize } from "../config/sequelize.adapter";
import { CustomError } from "../../application/errors/custom.error";

export function readSearch(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw CustomError.badRequest("INVALID_SEARCH");
  return value.trim().normalize("NFC") || undefined;
}

const definitions = {
  User: { table: "users", fields: ["r.name", "r.lastname", "r.email"] },
  Delegation: { table: "delegations", joins: "LEFT JOIN municipalities m ON m.id=r.municipality_id LEFT JOIN states st ON st.id=m.state_id", fields: ["r.name", "r.identifier", "m.name", "m.inegi_code", "st.name", "st.inegi_code"] },
  Guard: { table: "guards", joins: "LEFT JOIN users chief ON chief.id=r.guard_chief LEFT JOIN shifts s ON s.guard_id=r.id LEFT JOIN ambulances a ON a.id=s.ambulance_id LEFT JOIN users p ON p.id=s.paramedical_id LEFT JOIN users d ON d.id=s.driver_id", fields: ["chief.name", "chief.lastname", "s.name", "a.number", "p.name", "p.lastname", "d.name", "d.lastname"] },
  ChecklistSupply: { table: "checklist_supplies", joins: "LEFT JOIN shifts s ON s.id=r.shift_id LEFT JOIN ambulances a ON a.id=s.ambulance_id", fields: ["s.name", "a.number", "r.notes"] },
  ChecklistAmbulance: { table: "checklist_ambulances", joins: "LEFT JOIN shifts s ON s.id=r.shift_id LEFT JOIN ambulances a ON a.id=s.ambulance_id", fields: ["s.name", "a.number", "r.notes"] },
  Ambulance: { table: "ambulances", fields: ["r.number", "r.brand", "r.model"] },
  SupplyAmbulance: { table: "supplies_ambulances", fields: ["r.category", "r.specification", "r.measurement_unit"] },
  Shift: { table: "shifts", joins: "LEFT JOIN ambulances a ON a.id=r.ambulance_id LEFT JOIN users p ON p.id=r.paramedical_id LEFT JOIN users d ON d.id=r.driver_id", fields: ["r.name", "a.number", "p.name", "p.lastname", "d.name", "d.lastname"] },
  Supply: { table: "supplies", fields: ["r.category", "r.specification", "r.measurement_unit"] },
  SupplyReport: { table: "supply_reports", joins: "LEFT JOIN ambulances a ON a.id=r.ambulance_id LEFT JOIN delegations d ON d.id=a.delegation_id LEFT JOIN supply_report_items i ON i.report_id=r.id", fields: ["a.number", "d.name", "i.category", "i.specification"] },
  Question: { table: "questions", joins: "LEFT JOIN question_categories c ON c.id=r.category_id LEFT JOIN question_subcategories s ON s.id=r.subcategory_id", fields: ["r.question", "c.name", "s.name"] },
  Log: { table: "server_log", joins: "LEFT JOIN users u ON u.id=r.user_id", fields: ["r.description", "u.name", "u.lastname", "u.email"] },
  State: { table: "states", fields: ["r.name", "r.inegi_code"] },
  Municipality: { table: "municipalities", fields: ["r.name", "r.inegi_code"] },
  Area: { table: "areas_ambulance", fields: ["r.name", "r.section"] },
  QuestionCategory: { table: "question_categories", fields: ["r.name"] },
  QuestionSubcategory: { table: "question_subcategories", joins: "LEFT JOIN question_categories c ON c.id=r.category_id", fields: ["r.name", "c.name"] },
} satisfies Record<string, { table: string; fields: string[]; joins?: string }>;

export type SearchResource = keyof typeof definitions;
const quoteField = (field: string) => field.split(".").map((part) => `\`${part}\``).join(".");

/** Filter root IDs in WHERE: joined collections cannot duplicate results or alter page totals. */
export function withSearch(resource: SearchResource, search: string | undefined, conditions: WhereOptions = {}): WhereOptions {
  const terms = readSearch(search)?.split(/\s+/u);
  if (!terms?.length) return conditions;
  const definition: { table: string; fields: string[]; joins?: string } = definitions[resource];
  return { [Op.and]: [conditions, ...terms.map((term) => {
    // User input is always a quoted value; LIKE metacharacters are literal text.
    const pattern = sequelize.escape(`%${term.replace(/[\\%_]/g, "\\$&")}%`);
    const matches = definition.fields.map((field) => `${quoteField(field)} COLLATE utf8mb4_unicode_ci LIKE ${pattern}`).join(" OR ");
    return { id: { [Op.in]: literal(`(SELECT r.id FROM \`${definition.table}\` r ${definition.joins ?? ""} WHERE (${matches}))`) } };
  })] };
}

const normalizeText = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
export function matchesSearch(search: string | undefined, fields: string[]): boolean {
  const terms = readSearch(search)?.split(/\s+/u) ?? [];
  return terms.every((term) => fields.some((field) => normalizeText(field).includes(normalizeText(term))));
}
