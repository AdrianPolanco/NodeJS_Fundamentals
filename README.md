# payments

Sistema de pagos en **modo test**, construido como proyecto de aprendizaje del runtime de Node.js y TypeScript, y de cómo se opera un sistema de pagos: idempotencia, concurrencia, máquinas de estado, webhooks, outbox, ledger y reconciliación.

> ⚠️ **No usa dinero ni datos reales.** Stripe se usa exclusivamente en modo test. El backend nunca recibe ni guarda datos de tarjeta.

## Estado

**Fase actual: 0 — Arranque.** Todavía no hay código de aplicación; por ahora el repositorio contiene la infraestructura local.

| Fase | Tema                      | Listo cuando                                                                                               |
| ---- | ------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 0    | Arranque                  | Un clon limpio instala, prueba y arranca siguiendo este README                                             |
| 1    | API en memoria            | Dos requests simultáneos producen un solo cobro; se explica el bloqueo del event loop                      |
| 2    | Dominio y NestJS          | Transiciones inválidas probadas; un timeout queda en `UNKNOWN`                                             |
| 3    | PostgreSQL                | 20 requests con la misma clave crean un pago; sobrevive reinicios                                          |
| 4    | Stripe                    | Aprobación, rechazo, 3D Secure, captura y cancelación funcionan; la API valida a quién pertenece cada pago |
| 5    | Webhooks                  | Los duplicados se guardan una vez; si falla la persistencia no hay 2xx                                     |
| 6    | Outbox y worker           | Matar el relay o el worker no pierde eventos ni duplica efectos                                            |
| 7    | Ledger y reembolsos       | Los asientos cuadran; los reembolsos no exceden lo capturado                                               |
| 8    | Reconciliación            | Recupera un pago sin webhooks, sin duplicar el ledger                                                      |
| 9    | Producción (en modo test) | Un pago es trazable y un despliegue no pierde trabajo                                                      |
| 10   | Fallos y carga            | Cada fallo se diagnostica con evidencia y se verifica la recuperación                                      |

**Fuera de alcance:** marketplace, conversión de divisas, disputas, dinero real, liquidación (`SETTLED`) y payouts.

## Stack

| Área                      | Tecnología                                                    | Desde              |
| ------------------------- | ------------------------------------------------------------- | ------------------ |
| Runtime                   | Node.js LTS (versión fijada en el repo) + TypeScript `strict` | Fase 0             |
| HTTP                      | `node:http` → NestJS                                          | Fases 0–1 → Fase 2 |
| Base de datos             | PostgreSQL con `pg` y SQL directo, **sin ORM**                | Fase 3             |
| PSP                       | Stripe (modo test)                                            | Fase 4             |
| Mensajería                | RabbitMQ                                                      | Fase 6             |
| Calidad                   | SonarQube Cloud + SonarQube for IDE                           | Fase 1             |
| Seguridad y mantenimiento | Dependabot y CodeQL; Trivy                                    | Fase 2; Fase 9     |
| Observabilidad            | OpenTelemetry, Prometheus, Grafana, Jaeger                    | Fase 9             |
| Carga                     | k6                                                            | Fase 10            |

Costo objetivo de herramientas: **US$0**.

## Invariantes del sistema

Cada invariante aplica desde la fase que introduce su componente.

### Dinero

- Montos como **enteros en unidades menores** con código ISO 4217. Monedas soportadas: `DOP` y `USD`.
- Nunca `float`. Un `BIGINT` no se convierte a `number` sin garantizar que el valor es seguro.
- No se opera entre monedas distintas; no hay conversión de divisas.
- El backend determina el monto a cobrar; nunca confía en el precio enviado por el cliente.

### Estados e idempotencia

- Un timeout del PSP significa resultado desconocido (`UNKNOWN`), no `FAILED`.
- Las transiciones de estado se validan y se protegen contra concurrencia.
- Toda operación que mueve o reserva dinero lleva una **clave de idempotencia** estable, limitada por cliente y operación. Misma clave con distinto payload se rechaza.
- En PostgreSQL la unicidad se garantiza con constraints, no con "consultar y luego insertar".

### Persistencia y mensajes

- Nunca se llama a Stripe ni a otro servicio externo dentro de una transacción SQL.
- Una transacción usa un único client del pool, que siempre se libera.
- El cambio de estado, su `payment_event` y su fila de outbox van en la misma transacción.
- Entrega **at-least-once**: relay y consumidores toleran duplicados. El ack ocurre después de persistir el efecto.
- Reintentos limitados con backoff y jitter; los fallos agotados van a la DLQ.

### Webhooks

- La firma se verifica con el body crudo.
- Se responde 2xx solo después de guardar inbox y outbox en una transacción.
- Los eventos pueden llegar duplicados o desordenados.

### Ledger y reembolsos

- Doble entrada, append-only: débitos = créditos por asiento y moneda.
- Las correcciones son asientos compensatorios.
- El asiento de captura se guarda en la misma transacción que su cambio de estado.
- Reembolsos concurrentes no pueden exceder lo capturado.

## Requisitos

- [Git](https://git-scm.com/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) con Docker Compose v2
- Node.js LTS — la versión exacta se fijará en el repositorio al completar la fase 0

## Infraestructura local

`docker-compose.yaml` levanta las dependencias externas. La aplicación Node.js corre fuera de Docker.

| Servicio   | Imagen                           | Puerto local                                    | Se usa desde |
| ---------- | -------------------------------- | ----------------------------------------------- | ------------ |
| `postgres` | `postgres:18.1-alpine`           | `127.0.0.1:5432`                                | Fase 3       |
| `rabbitmq` | `rabbitmq:4.1-management-alpine` | `127.0.0.1:5672` (AMQP), `127.0.0.1:15672` (UI) | Fase 6       |

Los puertos solo escuchan en `localhost` y se pueden cambiar en `.env`.

```bash
# 1. Crear el archivo de entorno local (nunca se versiona)
cp .env.example .env

# 2. Levantar todo y esperar a que los healthchecks pasen
docker compose up -d --wait

#    ...o solo un servicio
docker compose up -d --wait postgres

# Estado y logs
docker compose ps
docker compose logs -f rabbitmq

# Detener (conserva los datos)
docker compose down

# Detener y borrar los volúmenes (reinicio limpio)
docker compose down -v
```

- **PostgreSQL:** `docker compose exec postgres psql -U <POSTGRES_USER> -d <POSTGRES_DB>`.
- **RabbitMQ Management UI:** <http://localhost:15672> con `RABBITMQ_USER` / `RABBITMQ_PASSWORD`.

Si falta una variable obligatoria en `.env`, Compose falla al arrancar en lugar de usar un valor por defecto.

## Comandos de la aplicación

Pendientes. Se documentarán aquí al cerrar la fase 0: instalar, arrancar, lint, formato, verificación de tipos, tests y build.

## Seguridad

Este repositorio es **público**.

- Nunca se versionan secretos, datos reales ni archivos `.env`. `.env.example` contiene solo valores ficticios.
- Solo se usan claves de Stripe en modo test.
- No se registran secretos ni payloads sensibles en logs o trazas.
- Secret scanning con push protection activo en el repositorio remoto.

## Forma de trabajo

- Ramas cortas y pull requests hacia `main`, con autorrevisión.
- CI desde la fase 0: lint, formato, tipos, tests y build.
- No se desactivan reglas, se omiten tests ni se usa `any` para poner el CI en verde; cualquier excepción requiere justificación escrita.
- La cobertura sirve para encontrar huecos, no para justificar tests sin aserciones útiles.

Cada funcionalidad sigue el mismo ciclo:

**definir comportamiento → versión mínima → romperla → entender → corregir con un test → documentarlo abajo.**

## Bitácora de aprendizaje

Qué falló, por qué y cómo se resolvió. Una entrada por hallazgo.

<!--
### AAAA-MM-DD · Fase N · Título corto
- **Qué pasó:**
- **Por qué:**
- **Cómo se resolvió (test que lo cubre):**
-->

### 30-11-2026 · Fase 0 · El cliente de pg no podia autenticarse con las variables de dotEnv

- **Qué pasó:** Al hacer el GET /health la DB me devolvia un status unhealthy con el mensaje de error "SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string" a pesar de que en el .env cambie el password de numeros a string e incluso le puse comillas. En un cliente de DB me entraba con esa misma password, asi que el docker-compose.yaml si estaba leyendo el .env, el problema estaba en el codigo.
- **Por qué:** Resulta que en ESModules, al hacer `import ... from ...` se ejecuta el codigo de primer nivel de ese archivo, por tanto, al hacer `import { healthCheck } from './helpers/healthCheck.ts';`, se creaba un `new Pool(...)` con valores `undefined` ANTES de que se leyera el .env con `dotenv.config()`. Esos valores vacios posteriormente se utilizaban en `const client = await pool.connect();`, `pg` no aceptaba esos valores y por eso devolvia ese error.
- **Cómo se resolvió (test que lo cubre):** En `main.ts` se cambio `import dotenv from 'dotenv';` por `import dotenv from 'dotenv/config';` para que en vez de simplemente importar el modulo `dotenv` se leyera inmediatamente el .env antes que todo lo demas, de modo que al ejecutarse `new Pool(...)` si leyera los valores correctos.
