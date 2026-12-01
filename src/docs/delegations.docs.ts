/**
 * @openapi
 * components:
 *   schemas:
 *     DelegationStateGeography:
 *       type: object
 *       properties:
 *         id: { type: integer, description: ID interno del estado. }
 *         name: { type: string }
 *         inegi_code:
 *           type: string
 *           nullable: true
 *           pattern: '^[0-9]{2}$'
 *           description: Clave oficial INEGI del estado, independiente del ID interno. Conserva los ceros iniciales.
 *           example: '01'
 *     DelegationMunicipalityGeography:
 *       type: object
 *       properties:
 *         id: { type: integer, description: ID interno del municipio. }
 *         name: { type: string }
 *         inegi_code:
 *           type: string
 *           nullable: true
 *           pattern: '^[0-9]{5}$'
 *           description: Clave oficial INEGI del municipio o demarcación (entidad y municipio), independiente del ID interno.
 *           example: '01001'
 */

/**
 * @openapi
 * /api/delegations/states:
 *   get:
 *     summary: Obtener estados
 *     description: Las claves inegi_code son textos oficiales de INEGI (2 dígitos para estados y 5 para municipios), independientes del id interno. Se conservan los ceros iniciales.
 *     tags: ['ENDPOINTS Gestión de delegaciones']
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Estados encontrados
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: array
 *                   items:
 *                     allOf:
 *                       - $ref: '#/components/schemas/DelegationStateGeography'
 *                       - type: object
 *                         properties:
 *                           municipalities:
 *                             type: array
 *                             items: { $ref: '#/components/schemas/DelegationMunicipalityGeography' }
 *             examples:
 *               response:
 *                 value:
 *                   success: true
 *                   data:
 *                     - id: 1
 *                       name: "Jalisco"
 *                       inegi_code: "14"
 *                       municipalities:
 *                         - id: 1
 *                           name: "Ameca"
 *                           inegi_code: "14006"
 *                         - id: 2
 *                           name: "Tala"
 *                           inegi_code: "14083"
 *       404:
 *         description: No se encontraron estados
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       401:
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */

/**
 * @openapi
 * /api/delegations/state/{stateId}/municipalities:
 *   get:
 *     summary: Obtener municipios según estado
 *     description: stateId es el ID interno del estado, no su clave INEGI. La respuesta es un arreglo de municipios con su clave oficial y la del estado.
 *     parameters:
 *       - in: path
 *         name: stateId
 *         required: true
 *         schema: { type: integer, minimum: 1 }
 *         description: ID interno del estado.
 *     tags: ['ENDPOINTS Gestión de delegaciones']
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Municipios encontrados
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 allOf:
 *                   - $ref: '#/components/schemas/DelegationMunicipalityGeography'
 *                   - type: object
 *                     properties:
 *                       state:
 *                         type: object
 *                         properties:
 *                           id: { type: integer }
 *                           inegi_code: { type: string, nullable: true, pattern: '^[0-9]{2}$', example: '14' }
 *             examples:
 *               response:
 *                 value:
 *                   - id: 1
 *                     name: "Ameca"
 *                     inegi_code: "14006"
 *                     state:
 *                       id: 1
 *                       inegi_code: "14"
 *       404:
 *         description: No se encontraron municipios
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       401:
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */

/**
 * @openapi
 * /api/delegations/create:
 *   post:
 *     summary: Crear delegación
 *     description: >
 *       Requiere municipalityId (ID interno). El nombre se genera con el municipio
 *       y su estado. identifier es opcional y se coloca después del municipio,
 *       por ejemplo Delegación Ameca SUR, Jalisco. Se admiten palabras, espacios y números, con un máximo de
 *       20 caracteres. Los números conservan sus dígitos en el nombre. Se recortan espacios exteriores;
 *       un valor omitido, null, vacío o compuesto de espacios se considera ausente.
 *       El nombre final debe ser único, sin distinguir mayúsculas y minúsculas.
 *       Puede haber varias delegaciones en un municipio con nombres diferentes.
 *       Cada delegación crea automáticamente su propia farmacia en la misma transacción.
 *     tags: ['ENDPOINTS Gestión de delegaciones']
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [municipalityId]
 *             properties:
 *               municipalityId: { type: integer, minimum: 1, description: ID interno del municipio. }
 *               identifier:
 *                 oneOf:
 *                   - { type: string, maxLength: 20, nullable: true }
 *                   - { type: number }
 *                 description: Texto o número de hasta 20 caracteres tras convertir a texto y recortar espacios. Opcional.
 *                 example: SUR
 *           examples:
 *             withIdentifier:
 *               value: { municipalityId: 1, identifier: SUR }
 *             numericIdentifier:
 *               value: { municipalityId: 1, identifier: 3 }
 *             multiwordIdentifier:
 *               value: { municipalityId: 1, identifier: Zona Sur }
 *             withoutIdentifier:
 *               value: { municipalityId: 1 }
 *     responses:
 *       200:
 *         description: Delegación creada. data mantiene el arreglo con el registro creado.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id: { type: string, format: uuid }
 *                       name: { type: string }
 *                       identifier: { type: string, nullable: true, maxLength: 20, description: Identificador opcional; null si no existe. }
 *                       municipality: { type: object }
 *                       createdAt: { type: string, format: date-time }
 *                       updatedAt: { type: string, format: date-time }
 *             examples:
 *               response:
 *                 value:
 *                   success: true
 *                   data:
 *                     - id: "2a4ee64b-5108-4b1e-a779-aff4d291a766"
 *                       name: "Delegación Ameca SUR, Jalisco"
 *                       identifier: "SUR"
 *                       municipality: {}
 *                       createdAt: "2026-11-30T00:00:00.000Z"
 *                       updatedAt: "2026-11-30T00:00:00.000Z"
 *       400:
 *         description: Datos inválidos, INVALID_DELEGATION_IDENTIFIER o DELEGATION_NAME_ALREADY_EXISTS.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *             examples:
 *               duplicateName:
 *                 value: { success: false, error: DELEGATION_NAME_ALREADY_EXISTS }
 *               invalidIdentifier:
 *                 value: { success: false, error: INVALID_DELEGATION_IDENTIFIER }
 *       401:
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */

/**
 * @openapi
 * /api/delegations/edit/{id}:
 *   put:
 *     summary: Editar delegación
 *     description: >
 *       Permite cambiar municipalityId e identifier. El nombre se regenera como
 *       Delegación {municipio} {identifier}, {estado}, omitiendo el identificador si está vacío.
 *       Si identifier no se envía, conserva el actual; null, vacío o solo espacios lo elimina.
 *       Admite texto o números, hasta 20 caracteres tras recortar espacios exteriores.
 *       El nombre final debe ser único, incluso al cambiar solo el identificador,
 *       sin distinguir mayúsculas y minúsculas. Un conflicto no modifica la delegación.
 *     tags: ['ENDPOINTS Gestión de delegaciones']
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [municipalityId]
 *             properties:
 *               municipalityId: { type: integer, minimum: 1 }
 *               identifier:
 *                 oneOf:
 *                   - { type: string, maxLength: 20, nullable: true }
 *                   - { type: number }
 *                 description: Omitir para conservar; null o vacío para quitar. Hasta 20 caracteres.
 *                 example: Zona Sur
 *           examples:
 *             preserveIdentifier:
 *               value: { municipalityId: 1 }
 *             changeIdentifier:
 *               value: { municipalityId: 1, identifier: Zona Sur }
 *             numericIdentifier:
 *               value: { municipalityId: 1, identifier: 3 }
 *             removeIdentifier:
 *               value: { municipalityId: 1, identifier: null }
 *     responses:
 *       200:
 *         description: Delegación actualizada
 *         content:
 *           application/json:
 *             examples:
 *               response:
 *                 value:
 *                   success: true
 *       400:
 *         description: INVALID_DELEGATION_IDENTIFIER si el identificador no es válido; DELEGATION_NAME_ALREADY_EXISTS si el nombre resultante pertenece a otra delegación; otros errores de datos inválidos.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *             examples:
 *               duplicateName:
 *                 value: { success: false, error: DELEGATION_NAME_ALREADY_EXISTS }
 *               invalidIdentifier:
 *                 value: { success: false, error: INVALID_DELEGATION_IDENTIFIER }
 *       401:
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */

/**
 * @openapi
 * /api/delegations/delete/{id}:
 *   delete:
 *     summary: Eliminar delegación
 *     tags: ['ENDPOINTS Gestión de delegaciones']
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Delegación actualizada
 *         content:
 *           application/json:
 *             examples:
 *               response:
 *                 value:
 *                   success: true
 *       400:
 *         description: Datos inválidos
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       401:
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */

/**
 * @openapi
 * /api/delegations/many:
 *   get:
 *     summary: Obtener delegaciones
 *     description: >
 *       Obtiene la lista de delegaciones registradas, con inegi_code en municipality y state.
 *       Las claves oficiales son textos y no sustituyen a los identificadores internos.
 *       Permite aplicar paginación mediante limit y offset.
 *       Si no se envían parámetros de paginación, devuelve todas las
 *       delegaciones. La propiedad total indica la cantidad de
 *       delegaciones registradas, independientemente de limit y offset.
 *     tags: ['ENDPOINTS Gestión de delegaciones']
 *     security: [{ bearerAuth: [] }]
 *
 *     parameters:
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *         description: Número máximo de delegaciones a devolver.
 *         example: 10
 *
 *       - in: query
 *         name: offset
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 0
 *         description: Número de delegaciones que se deben omitir antes de devolver resultados.
 *         example: 0
 *
 *     responses:
 *       200:
 *         description: Delegaciones obtenidas correctamente.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required:
 *                 - success
 *                 - data
 *                 - total
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   description: Lista de delegaciones obtenidas.
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       name:
 *                         type: string
 *                       identifier:
 *                         type: string
 *                         nullable: true
 *                         maxLength: 20
 *                         description: Identificador opcional; null si no existe.
 *                       municipality:
 *                         $ref: '#/components/schemas/DelegationMunicipalityGeography'
 *                       state:
 *                         $ref: '#/components/schemas/DelegationStateGeography'
 *                       pharmacy:
 *                         type: object
 *                         nullable: true
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *                 total:
 *                   type: integer
 *                   minimum: 0
 *                   description: >
 *                     Cantidad total de delegaciones registradas
 *                     sin aplicar limit ni offset.
 *                   example: 2
 *
 *             examples:
 *               withoutPagination:
 *                 summary: Respuesta sin paginación
 *                 value:
 *                   success: true
 *                   data:
 *                     - id: "2a4ee64b-5108-4b1e-a779-aff4d291a766"
 *                       name: "Delegación Ameca, Jalisco"
 *                       identifier: null
 *                       createdAt: "2025-11-07T19:43:15.000Z"
 *                       updatedAt: "2025-11-07T19:43:15.000Z"
 *                       municipality:
 *                         id: 1
 *                         name: "Ameca"
 *                         inegi_code: "14006"
 *                       state:
 *                         id: 1
 *                         name: "Jalisco"
 *                         inegi_code: "14"
 *                       pharmacy:
 *                         id: "258a3b7d-782f-4615-a2f1-21c1f50e7255"
 *                     - id: "63a5ed18-6bf9-4df8-a193-426d73d82dab"
 *                       name: "Delegación Guadalajara, Jalisco"
 *                       identifier: null
 *                       createdAt: "2025-11-08T10:30:00.000Z"
 *                       updatedAt: "2025-11-08T10:30:00.000Z"
 *                       municipality:
 *                         id: 2
 *                         name: "Guadalajara"
 *                         inegi_code: "14039"
 *                       state:
 *                         id: 1
 *                         name: "Jalisco"
 *                         inegi_code: "14"
 *                       pharmacy:
 *                         id: "7acb4ad2-3215-4e69-984e-821c36c341d8"
 *                   total: 2
 *
 *               withPagination:
 *                 summary: Respuesta con limit y offset
 *                 description: Consulta con limit=1 y offset=0.
 *                 value:
 *                   success: true
 *                   data:
 *                     - id: "63a5ed18-6bf9-4df8-a193-426d73d82dab"
 *                       name: "Delegación Guadalajara, Jalisco"
 *                       identifier: null
 *                       createdAt: "2025-11-08T10:30:00.000Z"
 *                       updatedAt: "2025-11-08T10:30:00.000Z"
 *                       municipality:
 *                         id: 2
 *                         name: "Guadalajara"
 *                         inegi_code: "14039"
 *                       state:
 *                         id: 1
 *                         name: "Jalisco"
 *                         inegi_code: "14"
 *                       pharmacy:
 *                         id: "7acb4ad2-3215-4e69-984e-821c36c341d8"
 *                   total: 2
 *
 *               emptyPage:
 *                 summary: Página sin resultados
 *                 value:
 *                   success: true
 *                   data: []
 *                   total: 2
 *
 *               noDelegations:
 *                 summary: Sin delegaciones registradas
 *                 value:
 *                   success: true
 *                   data: []
 *                   total: 0
 *
 *       400:
 *         description: Datos inválidos. Puede ocurrir si limit u offset no son válidos.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *
 *       401:
 *         description: No autorizado. Token no proporcionado o inválido.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @openapi
 * /api/delegations/one/{id}:
 *   get:
 *     summary: Obtener delegación
 *     description: Incluye la clave oficial inegi_code como texto dentro de municipality y state, conservando los IDs internos.
 *     tags: ['ENDPOINTS Gestión de delegaciones']
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Delegación obtenida
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     id: { type: string, format: uuid }
 *                     name: { type: string }
 *                     identifier: { type: string, nullable: true, maxLength: 20, description: Identificador opcional; null si no existe. }
 *                     municipality: { $ref: '#/components/schemas/DelegationMunicipalityGeography' }
 *                     state: { $ref: '#/components/schemas/DelegationStateGeography' }
 *                     pharmacy:
 *                       type: object
 *                       nullable: true
 *                       properties:
 *                         id: { type: string, format: uuid }
 *                     createdAt: { type: string, format: date-time }
 *                     updatedAt: { type: string, format: date-time }
 *             examples:
 *               response:
 *                 value:
 *                   success: true
 *                   data:
 *                     id: "2a4ee64b-5108-4b1e-a779-aff4d291a766"
 *                     name: "Delegación Ameca, Jalisco"
 *                     identifier: null
 *                     createdAt: "2025-11-07T19:43:15.000Z"
 *                     updatedAt: "2025-11-07T19:43:15.000Z"
 *                     municipality:
 *                       id: 1
 *                       name: "Ameca"
 *                       inegi_code: "14006"
 *                     state:
 *                       id: 1
 *                       name: "Jalisco"
 *                       inegi_code: "14"
 *                     pharmacy:
 *                       id: "258a3b7d-782f-4615-a2f1-21c1f50e7255"
 *       400:
 *         description: Datos inválidos
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       401:
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */

/**
 * @openapi
 * /api/delegations/members/{id}:
 *   get:
 *     summary: Obtener miembros de una delegación
 *     description: >
 *       Obtiene los usuarios pertenecientes a una delegación específica.
 *       Permite filtrar por rol y aplicar paginación mediante limit y offset.
 *       Si no se envían parámetros de paginación, devuelve todos los
 *       miembros que cumplen los filtros. La propiedad total indica
 *       la cantidad de miembros que coinciden con la delegación y el
 *       rol solicitado, independientemente de limit y offset.
 *     tags: ['ENDPOINTS Gestión de delegaciones']
 *     security: [{ bearerAuth: [] }]
 *
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: ID de la delegación.
 *         example: "63a5ed18-6bf9-4df8-a193-426d73d82dab"
 *
 *       - in: query
 *         name: role
 *         required: false
 *         schema:
 *           type: string
 *           enum:
 *             - general_admin
 *             - admin
 *             - head_guard
 *             - vehicle_operator
 *             - paramedical
 *         description: Rol por el cual se desea filtrar a los miembros.
 *         example: "paramedical"
 *
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *         description: Número máximo de miembros a devolver.
 *         example: 10
 *
 *       - in: query
 *         name: offset
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 0
 *         description: Número de miembros que se deben omitir antes de devolver resultados.
 *         example: 0
 *
 *     responses:
 *       200:
 *         description: Miembros de la delegación obtenidos correctamente.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required:
 *                 - success
 *                 - data
 *                 - total
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   description: Usuarios de la delegación que cumplen los filtros.
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       name:
 *                         type: string
 *                       lastname:
 *                         type: string
 *                       email:
 *                         type: string
 *                         format: email
 *                       status:
 *                         type: boolean
 *                       role:
 *                         type: string
 *                       signature:
 *                         type: string
 *                         nullable: true
 *                       photo:
 *                         type: string
 *                         nullable: true
 *                       phone:
 *                         type: string
 *                         nullable: true
 *                       position:
 *                         type: string
 *                       delegation:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *                 total:
 *                   type: integer
 *                   minimum: 0
 *                   description: >
 *                     Total de miembros que pertenecen a la delegación
 *                     y cumplen el filtro de rol, sin aplicar paginación.
 *                   example: 3
 *
 *             examples:
 *               withoutPagination:
 *                 summary: Respuesta sin paginación
 *                 value:
 *                   success: true
 *                   data:
 *                     - id: "3f5d3291-4160-436d-a11d-785204291e50"
 *                       name: "Admin"
 *                       lastname: "Seed"
 *                       email: "adminseed@vitalgest.mx"
 *                       status: true
 *                       role: "general_admin"
 *                       position: "developer"
 *                       delegation:
 *                         id: "63a5ed18-6bf9-4df8-a193-426d73d82dab"
 *                       createdAt: "2026-05-10T21:42:36.000Z"
 *                       updatedAt: "2026-05-10T21:45:06.000Z"
 *                     - id: "43a7bc86-5a19-4fc6-9add-887489221169"
 *                       name: "Jefe Guardia"
 *                       lastname: "Seed"
 *                       email: "jefeguardiaseed@vitalgest.mx"
 *                       status: true
 *                       role: "head_guard"
 *                       position: "Jefe de guardia"
 *                       delegation:
 *                         id: "63a5ed18-6bf9-4df8-a193-426d73d82dab"
 *                       createdAt: "2026-05-10T21:42:36.000Z"
 *                       updatedAt: "2026-05-10T21:42:36.000Z"
 *                     - id: "e8d02383-66a0-4ab0-8155-5c228933e84c"
 *                       name: "Paramedico"
 *                       lastname: "Seed"
 *                       email: "paramedicoseed@vitalgest.mx"
 *                       status: true
 *                       role: "paramedical"
 *                       position: "Paramedico"
 *                       delegation:
 *                         id: "63a5ed18-6bf9-4df8-a193-426d73d82dab"
 *                       createdAt: "2026-05-10T21:42:36.000Z"
 *                       updatedAt: "2026-05-10T21:42:36.000Z"
 *                   total: 3
 *
 *               withPaginationAndRole:
 *                 summary: Respuesta con role, limit y offset
 *                 description: >
 *                   Consulta filtrada por role=paramedical,
 *                   con limit=1 y offset=0.
 *                 value:
 *                   success: true
 *                   data:
 *                     - id: "e8d02383-66a0-4ab0-8155-5c228933e84c"
 *                       name: "Paramedico"
 *                       lastname: "Seed"
 *                       email: "paramedicoseed@vitalgest.mx"
 *                       status: true
 *                       role: "paramedical"
 *                       position: "Paramedico"
 *                       delegation:
 *                         id: "63a5ed18-6bf9-4df8-a193-426d73d82dab"
 *                       createdAt: "2026-05-10T21:42:36.000Z"
 *                       updatedAt: "2026-05-10T21:42:36.000Z"
 *                   total: 1
 *
 *               emptyPage:
 *                 summary: Página sin resultados
 *                 description: >
 *                   No existen registros en la página solicitada,
 *                   aunque hay miembros que cumplen los filtros.
 *                 value:
 *                   success: true
 *                   data: []
 *                   total: 3
 *
 *               noMembers:
 *                 summary: Sin miembros que cumplan los filtros
 *                 value:
 *                   success: true
 *                   data: []
 *                   total: 0
 *
 *       400:
 *         description: Datos inválidos. Puede ocurrir si id, role, limit u offset no son válidos.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *
 *       401:
 *         description: No autorizado. Token no proporcionado o inválido.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
