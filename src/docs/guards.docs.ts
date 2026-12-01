/**
 * @openapi
 * /api/guards/me:
 *   get:
 *     summary: Obtener mis guardias
 *     tags: ['ENDPOINTS Gestión de guardias']
 *     description: >
 *       Devuelve las guardias donde el usuario autenticado es jefe de guardia o está asignado como paramédico o chofer en un turno. El ID se obtiene exclusivamente de la autenticación, incluso para administradores. Conserva la estructura de GET /api/guards/many, incluidos los turnos de cada guardia. Se filtra por usuario y delegación antes de paginar y contar.
 *       limit y offset son opcionales. Si se omiten, se devuelven todos los registros propios. Sin resultados devuelve data vacío y total 0. total no depende de limit ni offset.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: limit
 *         required: false
 *         schema: { type: integer, minimum: 1 }
 *         example: 10
 *       - in: query
 *         name: offset
 *         required: false
 *         schema: { type: integer, minimum: 0 }
 *         example: 0
 *     responses:
 *       200:
 *         description: Listado del usuario autenticado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [success, data, total]
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 total: { type: integer, minimum: 0 }
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       date:
 *                         type: string
 *                         format: date-time
 *                       state:
 *                         type: string
 *                         example: "Nueva"
 *                       created_at:
 *                         type: string
 *                         format: date-time
 *                       updated_at:
 *                         type: string
 *                         format: date-time
 *                       guardChief:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                           name:
 *                             type: string
 *                           lastname:
 *                             type: string
 *                           email:
 *                             type: string
 *                             format: email
 *                       delegation:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                           name:
 *                             type: string
 *                       shifts:
 *                         type: array
 *                         description: Turnos asociados a la guardia.
 *                         items:
 *                           type: object
 *                           properties:
 *                             id:
 *                               type: string
 *                               format: uuid
 *                             name:
 *                               type: string
 *                             created_at:
 *                               type: string
 *                               format: date-time
 *                             updated_at:
 *                               type: string
 *                               format: date-time
 *                             ambulance:
 *                               type: object
 *                               nullable: true
 *                               properties:
 *                                 id:
 *                                   type: string
 *                                   format: uuid
 *                                 number:
 *                                   type: string
 *                                 km:
 *                                   type: integer
 *                                   minimum: 0
 *                                   maximum: 4294967295
 *                                   description: Kilometraje actual de la ambulancia.
 *                             paramedical:
 *                               type: object
 *                               nullable: true
 *                               properties:
 *                                 id:
 *                                   type: string
 *                                   format: uuid
 *                                 name:
 *                                   type: string
 *                                 lastname:
 *                                   type: string
 *                             driver:
 *                               type: object
 *                               nullable: true
 *                               properties:
 *                                 id:
 *                                   type: string
 *                                   format: uuid
 *                                 name:
 *                                   type: string
 *                                 lastname:
 *                                   type: string
 *                             checklistAmbulance:
 *                               type: object
 *                               nullable: true
 *                               additionalProperties: true
 *                             checklistSupplies:
 *                               type: object
 *                               nullable: true
 *                               additionalProperties: true
 *       400:
 *         description: Paginación inválida (INVALID_LIMIT o INVALID_OFFSET) o error de consulta
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       401:
 *         description: Autenticación requerida o token inválido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */

/**
 * @openapi
 * /api/guards/me/checklists:
 *   get:
 *     summary: Obtener mis checklist
 *     tags: ['ENDPOINTS Gestión de guardias']
 *     description: >
 *       El rol paramedical obtiene checklist de insumos de los turnos donde está asignado como paramédico. El rol vehicle_operator obtiene checklist de ambulancias de los turnos donde está asignado como chofer. No se determina la pertenencia por firmas ni se permite seleccionar otro usuario o tipo mediante parámetros. Devuelve los datos generales del checklist y su turno, guardia y ambulancia; las respuestas se consultan en los endpoints de detalle existentes. Se filtra por usuario y delegación antes de paginar y contar.
 *       limit y offset son opcionales. Si se omiten, se devuelven todos los registros propios. Sin resultados devuelve data vacío y total 0. total no depende de limit ni offset.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: limit
 *         required: false
 *         schema: { type: integer, minimum: 1 }
 *         example: 10
 *       - in: query
 *         name: offset
 *         required: false
 *         schema: { type: integer, minimum: 0 }
 *         example: 0
 *     responses:
 *       200:
 *         description: Listado del usuario autenticado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [success, data, total]
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 total: { type: integer, minimum: 0 }
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id: {"type": "string", "format": "uuid"}
 *                       shift_id: {"type": "string", "format": "uuid"}
 *                       deliverer_id: {"type": "string", "format": "uuid", "nullable": true}
 *                       recipient_id: {"type": "string", "format": "uuid", "nullable": true}
 *                       sign_deliverer_path: {"type": "string", "nullable": true}
 *                       sign_recipient_path: {"type": "string", "nullable": true}
 *                       notes: {"type": "string", "nullable": true}
 *                       createdAt: {"type": "string", "format": "date-time"}
 *                       updatedAt: {"type": "string", "format": "date-time"}
 *                       ambulance_id: {"type": "string", "format": "uuid", "description": "Solo para checklist de ambulancias."}
 *                       time: {"type": "string", "example": "08:30:00", "description": "Solo para checklist de ambulancias."}
 *                       km: {"type": "integer", "description": "Solo para checklist de ambulancias."}
 *                       gas_path: {"type": "string", "description": "Solo para checklist de ambulancias."}
 *                       shift: {"type": "object", "properties": {"id": {"type": "string", "format": "uuid"}, "name": {"type": "string"}, "guard": {"type": "object", "properties": {"id": {"type": "string", "format": "uuid"}, "date": {"type": "string", "format": "date-time"}, "state": {"type": "string"}}}, "ambulance": {"type": "object", "properties": {"id": {"type": "string", "format": "uuid"}, "number": {"type": "string"}, "km": {"type": "integer", "minimum": 0, "description": "Kilometraje actual de la ambulancia"}}}}}
 *       400:
 *         description: Paginación inválida (INVALID_LIMIT o INVALID_OFFSET) o error de consulta
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       401:
 *         description: Autenticación requerida o token inválido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */

/**
 * @openapi
 * /api/guards/create:
 *   post:
 *     summary: Crear guardia
 *     tags: ['ENDPOINTS Gestión de guardias']
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           examples:
 *             request:
 *               value:
 *                 guardChief: "e732b0e9-d9cf-4c6a-974f-8ca92937a132"
 *                 date: "2025-10-02"
 *                 delegationId: "d50b8d02-02a9-41a2-88e2-74e7c4baf9f0"
 *     responses:
 *       201:
 *         description: Delegación creada
 *         content:
 *           application/json:
 *             examples:
 *               response:
 *                 value:
 *                   success: true
 *                   data:
 *                     id: "2a4ee64b-5108-4b1e-a779-aff4d291a766"
 *                     guardChief:
 *                       id: "e732b0e9-d9cf-4c6a-974f-8ca92937a132"
 *                     date: "2025-10-03"
 *                     delegation:
 *                       id: "d0b0090f-0dd9-4337-8695-29de58535d25"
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
 * /api/guards/edit/{id}:
 *   put:
 *     summary: Editar guardia
 *     tags: ['ENDPOINTS Gestión de guardias']
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           examples:
 *             request:
 *               value:
 *                 guardChief: "e732b0e9-d9cf-4c6a-974f-8ca92937a132"
 *                 date: "2025-10-02"
 *                 delegationId: "d50b8d02-02a9-41a2-88e2-74e7c4baf9f0"
 *                 state: "Nueva"
 *     responses:
 *       200:
 *         description: Guardia actualizada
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
 * /api/guards/delete/{id}:
 *   delete:
 *     summary: Eliminar guardia
 *     tags: ['ENDPOINTS Gestión de guardias']
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Guardia eliminada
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
 * /api/guards/many:
 *   get:
 *     summary: Obtener guardias
 *     description: >
 *       Obtiene la lista de guardias registradas junto con sus
 *       responsables, delegaciones, turnos y checklists asociados.
 *       Permite aplicar paginación mediante limit y offset.
 *       Si no se envían parámetros de paginación, devuelve todas las
 *       guardias. La propiedad total indica la cantidad de guardias
 *       registradas, independientemente de limit y offset.
 *       Los turnos asociados no incrementan el conteo de guardias.
 *     tags: ['ENDPOINTS Gestión de guardias']
 *     security: [{ bearerAuth: [] }]
 *
 *     parameters:
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *         description: Número máximo de guardias a devolver.
 *         example: 10
 *
 *       - in: query
 *         name: offset
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 0
 *         description: Número de guardias que se deben omitir antes de devolver resultados.
 *         example: 0
 *
 *     responses:
 *       200:
 *         description: Guardias obtenidas correctamente.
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
 *                   description: Lista de guardias obtenidas.
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       date:
 *                         type: string
 *                         format: date-time
 *                       state:
 *                         type: string
 *                         example: "Nueva"
 *                       created_at:
 *                         type: string
 *                         format: date-time
 *                       updated_at:
 *                         type: string
 *                         format: date-time
 *                       guardChief:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                           name:
 *                             type: string
 *                           lastname:
 *                             type: string
 *                           email:
 *                             type: string
 *                             format: email
 *                       delegation:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                           name:
 *                             type: string
 *                       shifts:
 *                         type: array
 *                         description: Turnos asociados a la guardia.
 *                         items:
 *                           type: object
 *                           properties:
 *                             id:
 *                               type: string
 *                               format: uuid
 *                             name:
 *                               type: string
 *                             created_at:
 *                               type: string
 *                               format: date-time
 *                             updated_at:
 *                               type: string
 *                               format: date-time
 *                             ambulance:
 *                               type: object
 *                               nullable: true
 *                               properties:
 *                                 id:
 *                                   type: string
 *                                   format: uuid
 *                                 number:
 *                                   type: string
 *                                 km:
 *                                   type: integer
 *                                   minimum: 0
 *                                   maximum: 4294967295
 *                                   description: Kilometraje actual de la ambulancia.
 *                             paramedical:
 *                               type: object
 *                               nullable: true
 *                               properties:
 *                                 id:
 *                                   type: string
 *                                   format: uuid
 *                                 name:
 *                                   type: string
 *                                 lastname:
 *                                   type: string
 *                             driver:
 *                               type: object
 *                               nullable: true
 *                               properties:
 *                                 id:
 *                                   type: string
 *                                   format: uuid
 *                                 name:
 *                                   type: string
 *                                 lastname:
 *                                   type: string
 *                             checklistAmbulance:
 *                               type: object
 *                               nullable: true
 *                               additionalProperties: true
 *                             checklistSupplies:
 *                               type: object
 *                               nullable: true
 *                               additionalProperties: true
 *                 total:
 *                   type: integer
 *                   minimum: 0
 *                   description: >
 *                     Cantidad total de guardias distintas registradas,
 *                     sin aplicar limit ni offset.
 *                   example: 15
 *
 *             examples:
 *               withoutPagination:
 *                 summary: Respuesta sin paginación
 *                 value:
 *                   success: true
 *                   data:
 *                     - id: "5597ebcb-1311-4370-8499-128883eb0fde"
 *                       date: "2026-05-11T00:00:00.000Z"
 *                       state: "Nueva"
 *                       created_at: "2026-05-11T08:10:07.000Z"
 *                       updated_at: "2026-05-11T09:03:59.000Z"
 *                       guardChief:
 *                         id: "3f5d3291-4160-436d-a11d-785204291e50"
 *                         name: "Admin"
 *                         lastname: "Seed"
 *                         email: "adminseed@vitalgest.mx"
 *                       delegation:
 *                         id: "63a5ed18-6bf9-4df8-a193-426d73d82dab"
 *                         name: "Delegación Guadalajara, Jalisco"
 *                       shifts:
 *                         - id: "871a1d2f-4f4b-42a6-ba17-22dc9a09a639"
 *                           name: "Turno mañana"
 *                           created_at: "2026-05-11T08:10:07.000Z"
 *                           updated_at: "2026-05-11T09:03:59.000Z"
 *                           ambulance:
 *                             id: "5597ebcb-1311-4370-8499-128883eb0fde"
 *                             number: "AMB-001"
 *                             km: 1000
 *                           paramedical:
 *                             id: "e8d02383-66a0-4ab0-8155-5c228933e84c"
 *                             name: "Paramedico"
 *                             lastname: "Seed"
 *                           driver:
 *                             id: "871a1d2f-4f4b-42a6-ba17-22dc9a09a639"
 *                             name: "Chofer"
 *                             lastname: "Seed"
 *                           checklistAmbulance: null
 *                           checklistSupplies: null
 *                   total: 1
 *
 *               withPagination:
 *                 summary: Respuesta con limit y offset
 *                 description: >
 *                   Ejemplo de una consulta con limit=1 y offset=0.
 *                   Aunque se devuelve una guardia, existen 15 registradas.
 *                 value:
 *                   success: true
 *                   data:
 *                     - id: "5597ebcb-1311-4370-8499-128883eb0fde"
 *                       date: "2026-05-11T00:00:00.000Z"
 *                       state: "Nueva"
 *                       created_at: "2026-05-11T08:10:07.000Z"
 *                       updated_at: "2026-05-11T09:03:59.000Z"
 *                       guardChief:
 *                         id: "3f5d3291-4160-436d-a11d-785204291e50"
 *                         name: "Admin"
 *                         lastname: "Seed"
 *                         email: "adminseed@vitalgest.mx"
 *                       delegation:
 *                         id: "63a5ed18-6bf9-4df8-a193-426d73d82dab"
 *                         name: "Delegación Guadalajara, Jalisco"
 *                       shifts: []
 *                   total: 15
 *
 *               emptyPage:
 *                 summary: Página sin resultados
 *                 description: >
 *                   La página solicitada no contiene registros,
 *                   aunque existen guardias registradas.
 *                 value:
 *                   success: true
 *                   data: []
 *                   total: 15
 *
 *               noGuards:
 *                 summary: Sin guardias registradas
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
 * /api/guards/one/{id}:
 *   get:
 *     summary: Obtener guardia
 *     tags: ['ENDPOINTS Gestión de guardias']
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Guardia obtenida
 *         content:
 *           application/json:
 *             examples:
 *               response:
 *                 value:
 *                   success: true
 *                   data:
 *                     id: "5597ebcb-1311-4370-8499-128883eb0fde"
 *                     date: "2025-10-02"
 *                     state: "En curso | Nueva | Cerrada"
 *                     guardChief:
 *                       id: "6d3bd19a-a564-4054-be3f-4db99e116703"
 *                       name: "Yoangel"
 *                       lastname: "MIS"
 *                       email: "yoa13@outlook.com"
 *                     delegation:
 *                       id: "d50b8d02-02a9-41a2-88e2-74e7c4baf9f0"
 *                       name: "Delegación Ameca, Jalisco"
 *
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
