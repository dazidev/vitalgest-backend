import { ERROR_CODES } from "../../domain";
import { regularExp } from "../../infrastructure";

type CheckListAmbulanceDtoProps = {
  id?: string;
  ambulanceId?: string;
  shiftId?: string;
  km?: string;
  gasFile?: File;
  delivererId?: string;
  recipientId?: string;
  notes?: string;
};

export class CheckListAmbulanceEntityDto {
  readonly id?: string;
  readonly ambulanceId?: string;
  readonly shiftId?: string;
  readonly km?: string;
  readonly gasFile?: File;
  readonly delivererId?: string;
  readonly recipientId?: string;
  readonly notes?: string;

  private constructor(props: CheckListAmbulanceDtoProps) {
    Object.assign(this, props);
  }

  private static validateData(
    ambulanceId: string,
    shiftId: string,
    km: string /*gasFile: File*/,
  ) {
    if (!ambulanceId) return ERROR_CODES.MISSING_AMBULANCE_ID;
    if (!regularExp.uuid.test(ambulanceId))
      return ERROR_CODES.INVALID_AMBULANCE_ID;

    if (!shiftId) return ERROR_CODES.MISSING_SHIFT_ID;
    if (!regularExp.uuid.test(shiftId)) return ERROR_CODES.INVALID_SHIFT_ID;

    if (km === undefined || km === null || km === "")
      return ERROR_CODES.MISSING_KM;

    const kmNum = typeof km === "number" ? km : Number(km);
    if ((typeof km !== "number" && typeof km !== "string") ||
      (typeof km === "string" && !/^\d+$/.test(km)) ||
      !Number.isInteger(kmNum) || kmNum <= 0 || kmNum > 4_294_967_295) {
      return ERROR_CODES.INVALID_KM;
    }

    // todo: habilitar después
    //if (!gasFile) return ERROR_CODES.MISSING_GAS_FILE
    //if (!(gasFile instanceof File)) return ERROR_CODES.INVALID_GAS_FILE

    return true;
  }

  /*private static validateSign (signOperatorFile: File, signRecipientFile: File) {
    if (!signOperatorFile) return ERROR_CODES.MISSING_SIGN_OPERATOR_FILE
    if (!(signOperatorFile instanceof File)) return ERROR_CODES.INVALID_SIGN_OPERATOR_FILE

    if (!signRecipientFile) return ERROR_CODES.MISSING_SIGN_RECIPIENT_FILE
    if (!(signRecipientFile instanceof File)) return ERROR_CODES.INVALID_SIGN_RECIPIENT_FILE

    return true
  }*/

  static create(object: {
    [key: string]: any;
  }): [string?, CheckListAmbulanceEntityDto?] {
    const { ambulanceId, shiftId, km /*gasFile,*/ } = object;

    const error = this.validateData(ambulanceId, shiftId, km /*gasFile*/);
    if (!(error === true)) return [error];

    return [
      undefined,
      new CheckListAmbulanceEntityDto({
        ambulanceId,
        shiftId,
        km /*gasFile,*/,
      }),
    ];
  }

  static sign(object: {
    [key: string]: any;
  }): [string?, CheckListAmbulanceEntityDto?] {
    const { id, recipientId, delivererId, notes } = object;

    if (!id) return [ERROR_CODES.MISSING_CHECKLIST_AMBULANCE_ID];
    if (!regularExp.uuid.test(id))
      return [ERROR_CODES.INVALID_CHECKLIST_AMBULANCE_ID];
    if (!recipientId) return [ERROR_CODES.MISSING_RECIPIENT_ID];
    if (!regularExp.uuid.test(recipientId))
      return [ERROR_CODES.INVALID_RECIPIENT_ID];

    if (!delivererId) return [ERROR_CODES.MISSING_DELIVERER_ID];
    if (!regularExp.uuid.test(delivererId))
      return [ERROR_CODES.INVALID_DELIVERER_ID];

    return [
      undefined,
      new CheckListAmbulanceEntityDto({
        id,
        recipientId,
        delivererId,
        notes,
      }),
    ];
  }

  /*static edit(object: {[key: string]: any}): [string?, CheckListAmbulanceEntityDto?] {
    const { id, ambulanceId, shiftId, km, /*gasFile,*/ /*signOperatorFile, signRecipientFile, notes } = object
    
    if (!id) return [ERROR_CODES.MISSING_CHECKLIST_AMBULANCE_ID]
    if (!regularExp.uuid.test(id)) return [ERROR_CODES.INVALID_CHECKLIST_AMBULANCE_ID]

    const error = this.validateData(ambulanceId, shiftId, km, /*gasFile*/ /*)
    if (!(error === true)) return [error]

    const errorSign = this.validateSign(signOperatorFile, signRecipientFile)
    if (!(errorSign === true)) return [errorSign]

    return [undefined, new CheckListAmbulanceEntityDto({id, ambulanceId, shiftId, km, /*gasFile,*/ /*signOperatorFile, signRecipientFile, notes})]
  }*/

  static delete(object: {
    [key: string]: any;
  }): [string?, CheckListAmbulanceEntityDto?] {
    const { id } = object;

    if (!id) return [ERROR_CODES.MISSING_CHECKLIST_AMBULANCE_ID];
    if (!regularExp.uuid.test(id))
      return [ERROR_CODES.INVALID_CHECKLIST_AMBULANCE_ID];

    return [undefined, new CheckListAmbulanceEntityDto({ id })];
  }
}
