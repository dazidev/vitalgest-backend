export const mapUserRow = (r: any): object => ({
  id: r.id,
  name: r.name,
  lastname: r.lastname,
  email: r.email,
  status: r.status,
  role: r.role,
  signature: r.signature,
  photo: r.photo,
  phone: r.phone,
  position: r.position,
  delegation: {
    id: r.delegation_id,
  },
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

