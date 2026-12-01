import { ERROR_CODES } from "../../domain";
import { regularExp } from "../../infrastructure";

type AmbulanceDtoProps = {
  id?: string;
  number?: string;
  brand?: string;
  model?: string;
  km?: number;
  delegationId?: string;
};

export class AmbulanceEntityDto {
  readonly id?: string;
  readonly number?: string;
  readonly brand?: string;
  readonly model?: string;
  readonly km?: number;
  readonly delegationId?: string;

  private constructor(props: AmbulanceDtoProps) {
    Object.assign(this, props);
  }

  static create(object: {
    [key: string]: any;
  }): [string?, AmbulanceEntityDto?] {
    const { number, brand, model, delegationId, km } = object;

    if (!number) return [ERROR_CODES.MISSING_NUMBER];
    if (!brand) return [ERROR_CODES.MISSING_BRAND];
    if (!model) return [ERROR_CODES.MISSING_MODEL];
    if (!delegationId) return [ERROR_CODES.MISSING_DELEGATION_ID];

    if (km === undefined || km === null || km === "") return [ERROR_CODES.MISSING_KM];
    if ((typeof km !== "number" && typeof km !== "string") ||
      (typeof km === "string" && !/^\d+$/.test(km)) ||
      !Number.isInteger(Number(km)) || Number(km) < 0 || Number(km) > 4_294_967_295) {
      return [ERROR_CODES.INVALID_KM];
    }

    return [
      undefined,
      new AmbulanceEntityDto({ number, brand, model, delegationId, km: Number(km) }),
    ];
  }

  static edit(object: { [key: string]: any }): [string?, AmbulanceEntityDto?] {
    const { id, number, brand, model, delegationId } = object;

    if (!id) return [ERROR_CODES.MISSING_AMBULANCE_ID];
    if (!regularExp.uuid.test(id)) return [ERROR_CODES.INVALID_AMBULANCE_ID];
    if (!number) return [ERROR_CODES.MISSING_NUMBER];
    if (!brand) return [ERROR_CODES.MISSING_BRAND];
    if (!model) return [ERROR_CODES.MISSING_MODEL];
    if (!delegationId) return [ERROR_CODES.MISSING_DELEGATION_ID];

    return [
      undefined,
      new AmbulanceEntityDto({ id, number, brand, model, delegationId }),
    ];
  }

  static delete(object: {
    [key: string]: any;
  }): [string?, AmbulanceEntityDto?] {
    const { id } = object;

    if (!id) return [ERROR_CODES.MISSING_AMBULANCE_ID];
    if (!regularExp.uuid.test(id)) return [ERROR_CODES.INVALID_AMBULANCE_ID];

    return [undefined, new AmbulanceEntityDto({ id })];
  }
}
