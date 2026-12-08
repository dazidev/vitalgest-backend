/** Published search contracts for the existing list and catalog endpoints. */
export const SEARCH_ENDPOINTS: Record<string, string> = {
  "/api/adm/get-all/users": "Nombre, apellidos y correo del usuario",
  "/api/delegations/many": "Nombre de delegación, identifier, municipio, estado y sus claves INEGI",
  "/api/delegations/members/{id}": "Nombre, apellidos y correo del miembro",
  "/api/guards/many": "Nombre y apellidos del jefe de guardia, nombre de turno, número de ambulancia, nombre y apellidos del paramédico y chofer",
  "/api/guards/me": "Nombre y apellidos del jefe de guardia, nombre de turno, número de ambulancia, nombre y apellidos del paramédico y chofer",
  "/api/guards/me/checklists": "Nombre de turno, número de ambulancia y observaciones del checklist correspondiente al rol autenticado",
  "/api/ambulances/many": "Número de ambulancia, marca y modelo",
  "/api/ambulances/supplies/{id}": "Categoría, especificación y unidad de medida del insumo",
  "/api/shifts/guard/{id}": "Nombre de turno, número de ambulancia, nombre y apellidos del paramédico y chofer",
  "/api/supplies/pharmacy/{id}": "Categoría, especificación y unidad de medida del insumo",
  "/api/supply-reports": "Número de ambulancia, nombre de delegación, categoría y especificación de los insumos del pedido",
  "/api/questions": "Texto de pregunta, nombre de categoría y subcategoría",
  "/api/logs": "Descripción del evento, nombre, apellidos y correo de su usuario",
  "/api/delegations/states": "Nombre y clave INEGI del estado; los municipios de cada estado encontrado se devuelven completos",
  "/api/delegations/state/{stateId}/municipalities": "Nombre y clave INEGI del municipio dentro del estado de la ruta",
  "/api/ambulances/areas": "Nombre y sección del área",
  "/api/questions/categories": "Nombre de categoría",
  "/api/questions/subcategories": "Nombre de subcategoría y su categoría",
  "/api/checklists/ambulance/questions": "Texto de pregunta, nombre de categoría y subcategoría",
  "/api/logs/filters": "Entidad y acción. Se conservan únicamente las acciones coincidentes y las entidades con al menos una coincidencia",
};

const normalizePath = (path: string) => path.replace(/\{[^}]+\}/g, "{}").replace(/\/$/, "");

export function applySearchDocumentation(spec: any): void {
  for (const [path, fields] of Object.entries(SEARCH_ENDPOINTS)) {
    const documented = Object.keys(spec.paths).find((key) => normalizePath(key) === normalizePath(path));
    const operation = documented ? spec.paths[documented].get : undefined;
    if (!operation) throw new Error(`Falta documentación de búsqueda en GET ${path}`);
    operation.parameters ??= [];
    operation.parameters.push({
      in: "query", name: "search", required: false,
      schema: { type: "string" },
      description: `${fields}. Coincidencias parciales sin distinguir mayúsculas ni acentos. Todas las palabras deben coincidir en cualquiera de esos campos. Se recortan espacios exteriores. Omitido, vacío o solo espacios conserva el comportamiento anterior.`,
      example: path.includes("users") || path.includes("members") ? "juan perez" : "sur",
    });
    operation.description = `${operation.description ?? ""}\n\nBúsqueda opcional con search: ${fields}. Se combina con los filtros existentes y el alcance autorizado del usuario. Se aplica antes de paginar y calcular total; no recorta las relaciones devueltas. No agrega campos a la respuesta. Las listas sin coincidencias se devuelven vacías. Los errores de recurso padre inexistente se mantienen.`.trim();
    operation.responses ??= {};
    const response = operation.responses["400"] ?? {};
    operation.responses["400"] = {
      ...response,
      description: `${response.description ?? "Datos inválidos."} INVALID_SEARCH si search no es un único texto (por ejemplo, parámetros repetidos u objetos).`,
      content: {
        ...response.content,
        "application/json": {
          ...response.content?.["application/json"],
          schema: response.content?.["application/json"]?.schema ?? { $ref: "#/components/schemas/ErrorResponse" },
          examples: {
            ...response.content?.["application/json"]?.examples,
            invalidSearch: { value: { success: false, error: "INVALID_SEARCH" } },
          },
        },
      },
    };
  }
}
