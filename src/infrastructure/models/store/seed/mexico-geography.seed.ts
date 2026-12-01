import { createHash } from "node:crypto";
import { Transaction } from "sequelize";
import { Municipality, State } from "../models.store";
import { mexicoGeography, MexicoGeographyCatalog } from "./mexico-geography.data";

interface ExistingState { id: number; name: string; inegi_code?: string | null }
interface ExistingMunicipality extends ExistingState { state_id: number }
interface GeographicRow { name: string; inegi_code: string }
interface MunicipalityRow extends GeographicRow { stateCode: string }

const normalizeName = (name: string) => name.normalize("NFD")
  .replace(/\p{Diacritic}/gu, "").replace(/[^\p{Letter}\p{Number}]/gu, "").toLowerCase();

export function validateMexicoGeography(catalog: MexicoGeographyCatalog = mexicoGeography): void {
  const codes = new Set<string>();
  let count = 0;
  if (catalog.states.length !== 32 || catalog.stateCount !== 32) throw new Error("Expected 32 INEGI entities");
  for (let index = 0; index < catalog.states.length; index++) {
    const state = catalog.states[index];
    if (state.code !== String(index + 1).padStart(2, "0")) throw new Error("Invalid INEGI entity code");
    if (!state.name.trim() || state.name.length > 100) throw new Error("Invalid entity name");
    if (!state.municipalities.length || state.municipalityCount !== state.municipalities.length) {
      throw new Error(`Incomplete municipality list: ${state.code}`);
    }
    for (const municipality of state.municipalities) {
      if (!/^\d{5}$/.test(municipality.code) || !municipality.code.startsWith(state.code) || municipality.code.endsWith("000")) {
        throw new Error("Invalid municipality code or entity relationship");
      }
      if (codes.has(municipality.code)) throw new Error("Duplicate INEGI municipality code");
      if (!municipality.name.trim() || municipality.name.length > 100) throw new Error("Invalid municipality name");
      codes.add(municipality.code);
      count++;
    }
  }
  if (count !== catalog.municipalityCount) throw new Error("Incomplete national municipality list");
  const hash = createHash("sha256").update(JSON.stringify(catalog.states)).digest("hex");
  if (hash !== catalog.sha256) throw new Error("INEGI snapshot checksum mismatch");
}

/** Reconcile legacy names once; thereafter use official codes, never internal IDs. */
export function planMexicoGeography(
  existingStates: ExistingState[],
  existingMunicipalities: ExistingMunicipality[],
  catalog: MexicoGeographyCatalog = mexicoGeography,
) {
  validateMexicoGeography(catalog);
  const stateCreates: GeographicRow[] = [];
  const stateUpdates: Array<GeographicRow & { id: number }> = [];
  const municipalityCreates: MunicipalityRow[] = [];
  const municipalityUpdates: Array<MunicipalityRow & { id: number }> = [];
  const matchedStates = new Set<number>();
  const matchedMunicipalities = new Set<number>();
  for (const state of catalog.states) {
    const candidates = existingStates.filter((row) => row.inegi_code === state.code ||
      (!row.inegi_code && normalizeName(row.name) === normalizeName(state.name)));
    if (candidates.length > 1) throw new Error(`Ambiguous existing entity: ${state.code}`);
    const existing = candidates[0];
    if (existing) {
      if (matchedStates.has(existing.id)) throw new Error("Entity matched more than once");
      matchedStates.add(existing.id);
      if (existing.name !== state.name || existing.inegi_code !== state.code) {
        stateUpdates.push({ id: existing.id, name: state.name, inegi_code: state.code });
      }
    } else stateCreates.push({ name: state.name, inegi_code: state.code });

    const names = new Map<string, number>();
    for (const municipality of state.municipalities) {
      const name = normalizeName(municipality.name);
      names.set(name, (names.get(name) ?? 0) + 1);
    }
    for (const municipality of state.municipalities) {
      const name = normalizeName(municipality.name);
      const candidates = existingMunicipalities.filter((row) => row.inegi_code === municipality.code ||
        (!row.inegi_code && existing && String(row.state_id) === String(existing.id) && normalizeName(row.name) === name));
      if (candidates.length > 1 || (candidates.some((row) => !row.inegi_code) && names.get(name)! > 1)) {
        throw new Error(`Ambiguous existing municipality: ${municipality.code}`);
      }
      const row = candidates[0];
      const values = { name: municipality.name, inegi_code: municipality.code, stateCode: state.code };
      if (row) {
        if (!existing || String(row.state_id) !== String(existing.id) || matchedMunicipalities.has(row.id)) {
          throw new Error(`Invalid existing municipality relationship: ${municipality.code}`);
        }
        matchedMunicipalities.add(row.id);
        if (row.name !== municipality.name || row.inegi_code !== municipality.code) {
          municipalityUpdates.push({ ...values, id: row.id });
        }
      } else municipalityCreates.push(values);
    }
  }
  if (matchedStates.size !== existingStates.length || matchedMunicipalities.size !== existingMunicipalities.length) {
    throw new Error("Existing geography contains unmatched records; no records were removed");
  }
  return { stateCreates, stateUpdates, municipalityCreates, municipalityUpdates };
}

export async function seedMexicoGeography(transaction: Transaction) {
  const existingStates = await State.findAll({ transaction, lock: transaction.LOCK.UPDATE });
  const existingMunicipalities = await Municipality.findAll({ transaction, lock: transaction.LOCK.UPDATE });
  const plan = planMexicoGeography(existingStates, existingMunicipalities);
  for (const row of plan.stateUpdates) {
    await State.update({ name: row.name, inegi_code: row.inegi_code }, { where: { id: row.id }, transaction });
  }
  if (plan.stateCreates.length) await State.bulkCreate(plan.stateCreates, { transaction });
  const states = await State.findAll({ transaction });
  const stateIds = new Map(states.map((state) => [state.inegi_code!, state.id]));
  for (const row of plan.municipalityUpdates) {
    await Municipality.update({ name: row.name, inegi_code: row.inegi_code }, { where: { id: row.id }, transaction });
  }
  const additions = plan.municipalityCreates.map(({ stateCode, ...row }) => ({ ...row, state_id: stateIds.get(stateCode)! }));
  for (let start = 0; start < additions.length; start += 250) {
    await Municipality.bulkCreate(additions.slice(start, start + 250), { transaction });
  }
  // Verify exact membership and relationships inside the transaction before commit.
  const municipalities = await Municipality.findAll({ transaction });
  const remaining = planMexicoGeography(states, municipalities);
  if (Object.values(remaining).some((rows) => rows.length)) throw new Error("Incomplete geography import");
  return {
    states: states.length,
    municipalities: municipalities.length,
    statesCreated: plan.stateCreates.length,
    statesUpdated: plan.stateUpdates.length,
    municipalitiesCreated: plan.municipalityCreates.length,
    municipalitiesUpdated: plan.municipalityUpdates.length,
  };
}
