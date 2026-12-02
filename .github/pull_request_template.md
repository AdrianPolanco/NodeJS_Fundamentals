## Qué cambia y por qué

<!-- Una o dos frases. Enlaza el ticket de Plane, por ejemplo PAY-7. -->

## Cómo lo probé

<!-- Tests que agregué o ejecuté, y qué comprobé a mano. Si no hay tests, explica por qué. -->

## Autorrevisión

Leí mi propio diff en GitHub antes de integrar.

- [ ] `npm run check` pasa en local (tipos, lint, formato y tests)
- [ ] Hay un test que falla sin este cambio (o explico por qué no aplica)
- [ ] No hay secretos, claves, `.env`, datos reales ni información de un empleador
- [ ] No se registran secretos ni payloads sensibles en logs
- [ ] Actualicé el README o `CLAUDE.md` si cambió un comando, el stack o un invariante
- [ ] Si agregué una dependencia, dejé escrita la razón (ADR o esta descripción)

## Solo si aplica

- [ ] **Dinero:** montos como enteros en unidades menores, sin `float`, sin operar entre monedas
- [ ] **Concurrencia y transacciones:** un solo client por transacción, siempre liberado; ninguna llamada externa dentro de la transacción
- [ ] **Mensajes y reintentos:** tolera duplicados; el ack ocurre después de persistir
- [ ] **Idempotencia:** clave estable por cliente y operación, con `UNIQUE` en la base

## Notas para mí en el futuro

<!-- Qué falló, por qué y cómo se resolvió (para la bitácora del README). Borra esta sección si no hubo hallazgos. -->
