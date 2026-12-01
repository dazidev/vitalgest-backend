/**
 * @openapi
 * /api/checklists/ambulance/questions:
 *   get:
 *     summary: Obtener preguntas del checklist de ambulancia
 *     tags:
 *     - ENDPOINTS Gestión de Checklists
 *     description: Ordenadas por categoría, subcategoría y posición. Incluye los campos antiguos de
 *       nombres y órdenes calculados para compatibilidad.
 *     parameters:
 *     - in: query
 *       name: category
 *       required: false
 *       description: Orden de la categoría (entero positivo).
 *       schema:
 *         type: integer
 *         minimum: 1
 *         example: 2
 *     responses:
 *       '200':
 *         description: Preguntas obtenidas correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Question'
 *             example:
 *               success: true
 *               data:
 *               - id: 0e03b153-2a87-4357-9a30-95d31b6d2299
 *                 question: Limpieza de la unidad
 *                 category_id: 33333333-3333-4333-8333-333333333333
 *                 subcategory_id: null
 *                 order_question_category: 1
 *                 type_response: bool
 *                 category:
 *                   id: 33333333-3333-4333-8333-333333333333
 *                   name: Apariencia general
 *                   order: 1
 *                 subcategory: null
 *                 name_category: Apariencia general
 *                 order_category: 1
 *                 name_subcategory: null
 *                 order_subcategory: null
 *               - id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                 question: Licencia de conducir
 *                 category_id: 11111111-1111-4111-8111-111111111111
 *                 subcategory_id: 22222222-2222-4222-8222-222222222222
 *                 order_question_category: 1
 *                 type_response: bool
 *                 category:
 *                   id: 11111111-1111-4111-8111-111111111111
 *                   name: Compartimiento del operador
 *                   order: 2
 *                 subcategory:
 *                   id: 22222222-2222-4222-8222-222222222222
 *                   category_id: 11111111-1111-4111-8111-111111111111
 *                   name: Documentación
 *                   order: 1
 *                 name_category: Compartimiento del operador
 *                 order_category: 2
 *                 name_subcategory: Documentación
 *                 order_subcategory: 1
 *       '400':
 *         description: Solicitud inválida
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @openapi
 * /api/checklists/ambulance/create:
 *   post:
 *     summary: Crear checklist de ambulancia
 *     description: >
 *       km es obligatorio, entero positivo y debe ser estrictamente mayor que
 *       el kilometraje actual de la ambulancia. No se permiten lecturas iguales ni menores.
 *       Se bloquea la ambulancia mientras se valida y, en la misma transacción, se crea
 *       el checklist y se actualiza ambulance.km. Si falla una operación, no se guarda ninguna.
 *       El km del checklist conserva su lectura histórica; ambulance.km muestra la última
 *       lectura aceptada. Dos solicitudes simultáneas validan contra el último valor confirmado.
 *       No cambian las rutas, parámetros ni la estructura de la respuesta exitosa.
 *     tags:
 *     - ENDPOINTS Gestión de Checklists
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *             - ambulanceId
 *             - shiftId
 *             - km
 *             properties:
 *               ambulanceId:
 *                 type: string
 *                 format: uuid
 *               shiftId:
 *                 type: string
 *                 format: uuid
 *               km:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 4294967295
 *                 description: Debe ser estrictamente mayor que ambulance.km.
 *     responses:
 *       '200':
 *         description: Checklist creado
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               data:
 *                 id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                 ambulance_id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                 shift_id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                 time: '12:25:26'
 *                 km: 12345
 *                 gas_path: sin utilizar
 *       '400':
 *         description: >
 *           KM_NOT_GREATER_THAN_CURRENT si km es menor o igual al kilometraje actual.
 *           MISSING_KM si falta; INVALID_KM si es negativo, cero, fraccionario,
 *           no numérico o excede 4294967295. También conserva los errores de relaciones
 *           o checklist duplicado existentes.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             examples:
 *               mileageNotIncreased:
 *                 value: { success: false, error: KM_NOT_GREATER_THAN_CURRENT }
 *               invalidMileage:
 *                 value: { success: false, error: INVALID_KM }
 *       '401':
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @openapi
 * /api/checklists/ambulance/delete/{id}:
 *   delete:
 *     summary: Eliminar checklist de ambulancia
 *     tags:
 *     - ENDPOINTS Gestión de Checklists
 *     parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       description: ID del checklist
 *       schema:
 *         type: string
 *         format: uuid
 *     responses:
 *       '200':
 *         description: Checklist eliminado
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *       '400':
 *         description: Solicitud inválida
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '404':
 *         description: Recurso no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @openapi
 * /api/checklists/ambulance/{id}/sign:
 *   put:
 *     summary: Firmar checklist de ambulancia
 *     tags:
 *     - ENDPOINTS Gestión de Checklists
 *     parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       description: ID del checklist
 *       schema:
 *         type: string
 *         format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *             - recipientId
 *             - delivererId
 *             properties:
 *               recipientId:
 *                 type: string
 *                 format: uuid
 *               delivererId:
 *                 type: string
 *                 format: uuid
 *               notes:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       '200':
 *         description: Checklist firmado
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *       '400':
 *         description: Solicitud inválida
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '404':
 *         description: Recurso no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @openapi
 * /api/checklists/ambulance/answers/{id}:
 *   put:
 *     summary: Guardar respuestas del checklist de ambulancia
 *     tags:
 *     - ENDPOINTS Gestión de Checklists
 *     parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       description: ID del checklist
 *       schema:
 *         type: string
 *         format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *             - answers
 *             properties:
 *               answers:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: object
 *                   required:
 *                   - questionId
 *                   - type
 *                   properties:
 *                     questionId:
 *                       type: string
 *                       format: uuid
 *                     type:
 *                       type: string
 *                       enum:
 *                       - bool
 *                       - option
 *                       - text
 *                       - bool_option
 *                       - bool_text
 *                       - option_text
 *                       - bool_option_text
 *                     valueBool:
 *                       type: boolean
 *                       nullable: true
 *                     valueOption:
 *                       type: string
 *                       nullable: true
 *                     valueText:
 *                       type: string
 *                       nullable: true
 *                 example:
 *                 - questionId: 43a06473-2862-4d1a-90af-6051f20d8509
 *                   type: bool
 *                   valueBool: true
 *                 - questionId: 43a06473-2862-4d1a-90af-6051f20d8509
 *                   type: option
 *                   valueOption: bueno
 *     responses:
 *       '200':
 *         description: Respuestas guardadas
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *       '400':
 *         description: Solicitud inválida
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '404':
 *         description: Recurso no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @openapi
 * /api/checklists/ambulance/{id}:
 *   get:
 *     summary: Obtener checklist de ambulancia con respuestas
 *     tags:
 *     - ENDPOINTS Gestión de Checklists
 *     description: Incluye respuestas, preguntas, categorías y subcategorías relacionadas. Los campos
 *       name_category, order_category, name_subcategory y order_subcategory se calculan en el servicio
 *       para mantener compatibilidad. ambulance.km es el kilometraje actual de la unidad;
 *       el km del checklist conserva la lectura registrada en esa revisión.
 *     parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       description: ID del checklist de ambulancia
 *       schema:
 *         type: string
 *         format: uuid
 *     responses:
 *       '200':
 *         description: Checklist encontrado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/ChecklistAmbulanceDetail'
 *             example:
 *               success: true
 *               data:
 *                 id: 36c23dc9-54a6-46a6-985b-e12135a8cb07
 *                 time: 02:51:48
 *                 km: 46
 *                 gas_path: sin utilizar
 *                 sign_deliverer_path: null
 *                 sign_recipient_path: null
 *                 notes: El notario
 *                 createdAt: '2026-05-20T02:51:48.000Z'
 *                 updatedAt: '2026-05-20T02:53:06.000Z'
 *                 ambulance:
 *                   id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                   number: DF434F7
 *                   km: 1000
 *                 shift:
 *                   id: 89b576c4-e58a-499c-8bc3-5530e4464cdf
 *                   guard:
 *                     id: 160fc040-1612-438a-975f-ffcfa60614e3
 *                     date: '2026-05-20T00:00:00.000Z'
 *                     state: Cerrada
 *                     guardChief:
 *                       id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                       name: Jefe Guardia
 *                       lastname: Seed
 *                   paramedical:
 *                     id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                     name: Paramedico
 *                     lastname: Seed
 *                   driver:
 *                     id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                     name: Chofer
 *                     lastname: Seed
 *                 recipient:
 *                   id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                   name: Jefe Guardia
 *                   lastname: Seed
 *                 deliverer:
 *                   id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                   name: Jefe Guardia
 *                   lastname: Seed
 *                 answers:
 *                 - id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                   question:
 *                     id: 0e03b153-2a87-4357-9a30-95d31b6d2299
 *                     question: Limpieza de la unidad
 *                     category_id: 33333333-3333-4333-8333-333333333333
 *                     subcategory_id: null
 *                     order_question_category: 1
 *                     type_response: bool
 *                     category:
 *                       id: 33333333-3333-4333-8333-333333333333
 *                       name: Apariencia general
 *                       order: 1
 *                     subcategory: null
 *                     name_category: Apariencia general
 *                     order_category: 1
 *                     name_subcategory: null
 *                     order_subcategory: null
 *                   components:
 *                     id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                     type: bool
 *                     value_bool: true
 *                     value_option: null
 *                     value_text: null
 *                 - id: 8ed1c998-1e9e-4fb7-8c90-a9049bb9da71
 *                   question:
 *                     id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                     question: Licencia de conducir
 *                     category_id: 11111111-1111-4111-8111-111111111111
 *                     subcategory_id: 22222222-2222-4222-8222-222222222222
 *                     order_question_category: 1
 *                     type_response: bool
 *                     category:
 *                       id: 11111111-1111-4111-8111-111111111111
 *                       name: Compartimiento del operador
 *                       order: 2
 *                     subcategory:
 *                       id: 22222222-2222-4222-8222-222222222222
 *                       category_id: 11111111-1111-4111-8111-111111111111
 *                       name: Documentación
 *                       order: 1
 *                     name_category: Compartimiento del operador
 *                     order_category: 2
 *                     name_subcategory: Documentación
 *                     order_subcategory: 1
 *                   components:
 *                     id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                     type: bool
 *                     value_bool: true
 *                     value_option: null
 *                     value_text: null
 *       '400':
 *         description: Solicitud inválida
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '404':
 *         description: Recurso no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @openapi
 * /api/checklists/supply/create:
 *   post:
 *     summary: Crear checklist de suministros
 *     tags:
 *     - ENDPOINTS Gestión de Checklists
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *             - shiftId
 *             properties:
 *               shiftId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       '201':
 *         description: Checklist creado
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               data:
 *                 id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                 shift_id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                 sign_deliverer_path: null
 *                 sign_recipient_path: null
 *                 createdAt: '2026-05-20T02:53:44.000Z'
 *                 updatedAt: '2026-05-20T02:53:44.000Z'
 *       '400':
 *         description: Solicitud inválida
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @openapi
 * /api/checklists/supply/delete/{id}:
 *   delete:
 *     summary: Eliminar checklist de suministros
 *     tags:
 *     - ENDPOINTS Gestión de Checklists
 *     parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       description: ID del checklist de suministros
 *       schema:
 *         type: string
 *         format: uuid
 *     responses:
 *       '200':
 *         description: Checklist eliminado correctamente
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *       '400':
 *         description: Solicitud inválida
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '404':
 *         description: Recurso no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @openapi
 * /api/checklists/supply/{id}/sign:
 *   put:
 *     summary: Firmar checklist de suministros
 *     description: >
 *       Registra las firmas del responsable que entrega y
 *       del responsable que recibe la ambulancia.
 *       Al firmar, genera automáticamente un reporte
 *       informativo de reabastecimiento con los suministros
 *       que presentan cantidades inferiores al mínimo.
 *       Solo se crea el reporte si existe al menos un suministro con
 *       required_quantity mayor que cero. Si no hay faltantes (o no hay
 *       respuestas), se guardan las firmas y se devuelve success: true
 *       sin crear reporte ni renglones de pedido.
 *       Si ya existe un reporte asociado al checklist,
 *       no se genera uno nuevo.
 *       El parámetro id es el ID del checklist, no el ID del turno.
 *       Se comprueba primero su existencia (404), después el acceso a su delegación
 *       (403) y finalmente la existencia de los firmantes (400) y su coherencia
 *       territorial con el checklist (403). Distinguir 403 de 404 confirma únicamente
 *       la existencia de un ID ajeno, sin devolver su información.
 *     tags:
 *     - ENDPOINTS Gestión de Checklists
 *     parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       description: ID del checklist de suministros
 *       schema:
 *         type: string
 *         format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *             - recipientId
 *             - delivererId
 *             properties:
 *               recipientId:
 *                 type: string
 *                 format: uuid
 *               delivererId:
 *                 type: string
 *                 format: uuid
 *               notes:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       '200':
 *         description: Checklist firmado correctamente
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *       '400':
 *         description: Solicitud inválida. INVALID_DELIVERER_ID si no existe quien entrega; INVALID_RECIPIENT_ID si no existe quien recibe.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '404':
 *         description: CHECKLIST_SUPPLY_NOT_FOUND. No existe un checklist de insumos con ese ID, aunque el ID corresponda a un turno.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example: { success: false, error: CHECKLIST_SUPPLY_NOT_FOUND }
 *       '403':
 *         description: DELEGATION_ACCESS_DENIED si el checklist pertenece a otra delegación. DELEGATION_MISMATCH si un firmante no pertenece a la delegación del checklist. UNAUTHORIZED_RANK si el rol no tiene permiso.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *             examples:
 *               otherDelegation:
 *                 value: { success: false, error: DELEGATION_ACCESS_DENIED }
 *               unauthorizedRole:
 *                 value: { success: false, error: UNAUTHORIZED_RANK }
 *               inconsistentDelegations:
 *                 value: { success: false, error: DELEGATION_MISMATCH }
 */

/**
 * @openapi
 * /api/checklists/supply/answers/{id}:
 *   put:
 *     summary: Guardar respuestas del checklist de suministros
 *     description: >
 *       id corresponde al checklist de insumos, no al turno. Primero se comprueba
 *       la existencia del checklist (404) y después el acceso del usuario a su
 *       delegación (403), antes de guardar respuestas o modificar cantidades.
 *       Distinguir 403 de 404 confirma únicamente la existencia de un ID ajeno,
 *       sin devolver su información.
 *
 *       Registra las cantidades físicas de suministros reportadas
 *       por el operador durante la revisión de una ambulancia.
 *       El sistema actualiza el inventario de la ambulancia y
 *       calcula automáticamente la cantidad faltante para alcanzar
 *       el mínimo establecido.
 *
 *       requiredQuantity = max(0, minQuantity - reportedQuantity).
 *     tags:
 *       - ENDPOINTS Gestión de Checklists
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID del checklist de suministros
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - answers
 *             properties:
 *               answers:
 *                 type: array
 *                 minItems: 1
 *                 description: Suministros revisados por el operador
 *                 items:
 *                   type: object
 *                   required:
 *                     - supplyId
 *                     - reportedQuantity
 *                   properties:
 *                     supplyId:
 *                       type: string
 *                       format: uuid
 *                       description: ID propio del registro en ambulancia, no el ID del suministro de farmacia
 *                     reportedQuantity:
 *                       type: integer
 *                       minimum: 0
 *                       description: Cantidad física encontrada por el operador
 *           example:
 *             answers:
 *               - supplyId: 43a06473-2862-4d1a-90af-6051f20d8509
 *                 reportedQuantity: 2
 *     responses:
 *       '200':
 *         description: Respuestas guardadas correctamente
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *       '400':
 *         description: Datos inválidos o suministro no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: Autenticación requerida o token inválido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '404':
 *         description: CHECKLIST_SUPPLY_NOT_FOUND. El ID no corresponde a un checklist de insumos existente.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *             example: { success: false, error: CHECKLIST_SUPPLY_NOT_FOUND }
 *       '403':
 *         description: DELEGATION_ACCESS_DENIED si el checklist pertenece a otra delegación. UNAUTHORIZED_RANK si el rol no tiene permiso.
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *             examples:
 *               otherDelegation:
 *                 value: { success: false, error: DELEGATION_ACCESS_DENIED }
 *               unauthorizedRole:
 *                 value: { success: false, error: UNAUTHORIZED_RANK }
 */

/**
 * @openapi
 * /api/checklists/supply/{id}:
 *   get:
 *     summary: Obtener checklist de suministros por ID
 *     description: >
 *       ambulance.km es el kilometraje actual de la unidad; el km propio del checklist
 *       de ambulancia conserva la lectura registrada en esa revisión.
 *       Obtiene la información del checklist de suministros,
 *       incluyendo la ambulancia, el turno, los responsables,
 *       las firmas y las respuestas registradas.
 *       Cada respuesta contiene la cantidad mínima establecida,
 *       la cantidad reportada por el operador y la cantidad
 *       faltante calculada automáticamente.
 *     tags:
 *     - ENDPOINTS Gestión de Checklists
 *     parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       description: ID del checklist de suministros
 *       schema:
 *         type: string
 *         format: uuid
 *     responses:
 *       '200':
 *         description: Checklist de suministros encontrado
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               data:
 *                 id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                 sign_deliverer_path: null
 *                 sign_recipient_path: null
 *                 notes: ''
 *                 createdAt: '2026-05-20T02:53:44.000Z'
 *                 updatedAt: '2026-05-20T02:59:41.000Z'
 *                 shift:
 *                   id: 89b576c4-e58a-499c-8bc3-5530e4464cdf
 *                   guard:
 *                     id: 160fc040-1612-438a-975f-ffcfa60614e3
 *                     date: '2026-05-20T00:00:00.000Z'
 *                     state: Cerrada
 *                     guardChief:
 *                       id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                       name: Jefe Guardia
 *                       lastname: Seed
 *                   paramedical:
 *                     id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                     name: Paramedico
 *                     lastname: Seed
 *                   driver:
 *                     id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                     name: Chofer
 *                     lastname: Seed
 *                 ambulance:
 *                   id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                   number: DF434F7
 *                   km: 1000
 *                 recipient:
 *                   id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                   name: Jefe Guardia
 *                   lastname: Seed
 *                 deliverer:
 *                   id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                   name: Jefe Guardia
 *                   lastname: Seed
 *                 answers:
 *                 - id: 43a06473-2862-4d1a-90af-6051f20d8509
 *                   ambulance_supply_id: 22222222-2222-4222-8222-222222222222
 *                   pharmacy_supply_id: 11111111-1111-4111-8111-111111111111
 *                   category: Estetoscopio
 *                   specification: Pediatrico
 *                   min_quantity: 3
 *                   reported_quantity: 2
 *                   required_quantity: 1
 *                   measurement_unit: unit
 *                   createdAt: '2026-05-20T02:59:41.000Z'
 *                   updatedAt: '2026-05-20T02:59:41.000Z'
 *                   area:
 *                     id: 1
 *                     name: EQUIPO DE VÍAS AÉREAS
 *                     section: GABINETE 1
 *                     order: 1
 *       '400':
 *         description: Solicitud inválida
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '401':
 *         description: No autorizado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       '404':
 *         description: Recurso no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
