export class DelegationEntity {
  constructor(
    public id?: string,
    public municipalityId?: number,
    public pharmacyId?: string,
    public identifier?: string | null
  ) {}

  static fromObject(object: { [key: string]: any }) {
    const { id, municipalityId, pharmacyId, identifier } = object;
    return new DelegationEntity(id, municipalityId, pharmacyId, identifier);
  }
}
