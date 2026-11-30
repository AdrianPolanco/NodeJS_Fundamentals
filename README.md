# payments

Sistema de pagos en **modo test**, construido como proyecto de aprendizaje del runtime de Node.js y TypeScript, y de cómo se opera un sistema de pagos. La teoría aparece junto al código que la necesita, y cada fase deja algo funcionando.

> ⚠️ **No usa dinero ni datos reales.** Stripe se usa exclusivamente en modo test. El backend nunca recibe ni guarda datos de tarjeta.

## Alcance

Crear, confirmar, capturar, cancelar y reembolsar pagos en `DOP` y `USD`, con Stripe en modo test. Incluye idempotencia, webhooks, outbox, worker, ledger y reconciliación.

**Fuera de alcance:** marketplace, conversión de divisas, disputas, dinero real, liquidación bancaria (`SETTLED`) y payouts.

## Estado

**Fase actual: 0 — Arranque.** El detalle de cada fase está en la [hoja de ruta](#hoja-de-ruta).

| Fase | Tema                      | Semana |
| ---- | ------------------------- | ------ |
| 0    | Arranque                  | 1      |
| 1    | API cruda en memoria      | 2      |
| 2    | Dominio y NestJS          | 3      |
| 3    | PostgreSQL                | 4–5    |
| 4    | Stripe                    | 6–7    |
| 5    | Webhooks                  | 8      |
| 6    | Outbox y worker           | 9–10   |
| 7    | Ledger y reembolsos       | 11     |
| 8    | Reconciliación            | 12     |
| 9    | Producción (en modo test) | 13     |
| 10   | Fallos y carga            | 14     |

## Stack

### Runtime y compilación

| Elemento                     | Valor                                                                                                                                       | Dónde se define                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Runtime                      | Node.js **24 LTS**                                                                                                                          | `.nvmrc` y `package.json` → `engines` (`>=24 <25`) |
| Gestor de paquetes           | npm 11                                                                                                                                      | `package-lock.json`                                |
| Lenguaje                     | TypeScript **6.0** (`~6.0.3`: solo parches)                                                                                                 | `package.json` → `devDependencies`                 |
| Tipos de Node                | `@types/node` **24.x** (misma versión mayor que el runtime)                                                                                 | `package.json` → `devDependencies`                 |
| Sistema de módulos           | **ES modules** (`import`/`export`), sin CommonJS                                                                                            | `package.json` → `"type": "module"`                |
| Resolución de módulos        | `module` y `moduleResolution`: `"nodenext"`                                                                                                 | `tsconfig.json`                                    |
| Target y librería ECMAScript | `es2024` (sin DOM)                                                                                                                          | `tsconfig.json`                                    |
| Ejecución de `.ts`           | Desarrollo y tests: **tsx** (compila al vuelo con esbuild). Producción: `tsc` → `dist/` → `node`                                            | `package.json` → `scripts`; `tsconfig.build.json`  |
| Chequeo de tipos             | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noImplicitOverride`, `noFallthroughCasesInSwitch` | `tsconfig.json`                                    |
| Disciplina de imports        | `verbatimModuleSyntax`, `isolatedModules`, `noUncheckedSideEffectImports`, `moduleDetection: "force"`                                       | `tsconfig.json`                                    |
| Tests                        | `node:test` + `node:assert` (incluidos en Node), cargando tsx con `--import tsx`                                                            | `package.json` → `scripts.test`                    |

**¿Por qué TypeScript 6 y no 7?** TypeScript 7, el compilador nativo, ya no expone la API de JavaScript (`createProgram` y similares) que usa `typescript-eslint`, y este solo soporta `typescript <6.1`. El lenguaje y las opciones de `tsconfig` son los mismos. Se volverá a TypeScript 7 cuando `typescript-eslint` lo soporte.

**Se puede usar todo TypeScript:** `enum`, _parameter properties_ (`constructor(private readonly x: T)`), clases abstractas, sobrecargas, genéricos, etc. Node 24 por sí solo no lo permite: su _type stripping_ solo **borra** tipos y rechaza `enum` con `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`. Por eso en desarrollo y tests el código se ejecuta con **tsx**, que lo **compila** al vuelo.

**Ejecutar no es verificar.** tsx compila un archivo a la vez y **no comprueba tipos**: un error de tipos no impide que `npm run dev` arranque. Los tipos solo los verifica `tsc` (`npm run typecheck`), y por eso el CI ejecuta los dos.

Hay dos archivos de configuración:

- `tsconfig.json` verifica `src/` y `test/` sin emitir nada.
- `tsconfig.build.json` lo extiende y compila solo `src/` a `dist/`.

Consecuencias en el código:

- Los imports relativos llevan **extensión `.ts`**: `import { x } from "./x.ts"`. Al compilar, `tsc` la reescribe a `.js`.
- Los imports que solo traen tipos usan `import type`.
- Preferir **enums de string** (`DOP = "DOP"`) a los numéricos: un enum numérico acepta cualquier `number` y se serializa como número en JSON y en la base de datos.
- `namespace` está permitido por el compilador, pero ESLint lo marca (`@typescript-eslint/no-namespace`): con ES modules, cada archivo ya es un espacio de nombres.

**A revisar en la fase 2:** la inyección de dependencias de NestJS necesita `emitDecoratorMetadata`, y tsx (esbuild) **no emite esa metadata**. Al migrar, desarrollo y tests pasarán a la CLI de Nest, que compila con `tsc` o con SWC, y se activarán `experimentalDecorators` y `emitDecoratorMetadata`.

### Componentes y dónde viven

Va **sin ORM** a propósito: el objetivo es ver las transacciones y los bloqueos, no esconderlos.

| Componente                          | Para qué                                            | Dónde vive                                                                   | Desde         |
| ----------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------- | ------------- |
| API (`node:http` → NestJS)          | HTTP de pagos                                       | Proceso Node en local, fuera de Docker. Contenedor desde la fase 9           | 0 (NestJS: 2) |
| Relay de outbox y worker            | Publicar y consumir eventos                         | Procesos Node en local. Contenedores desde la fase 9                         | 6             |
| PostgreSQL 18 (`pg`, SQL directo)   | Persistencia                                        | Docker Compose (local)                                                       | 3             |
| RabbitMQ 4.1                        | Mensajería                                          | Docker Compose (local)                                                       | 6             |
| Stripe                              | PSP, solo en modo test                              | Cloud (SaaS de Stripe)                                                       | 4             |
| Stripe CLI                          | Reenviar y disparar webhooks hacia local            | CLI instalada en la máquina                                                  | 5             |
| OpenTelemetry SDK                   | Instrumentar trazas, métricas y logs                | Dentro de la app (dependencia npm)                                           | 9             |
| OpenTelemetry Collector             | Recibir OTLP de la app y repartirlo a los backends  | Docker Compose (local)                                                       | 9             |
| Prometheus                          | Métricas                                            | Docker Compose (local)                                                       | 9             |
| Tempo                               | Trazas                                              | Docker Compose (local)                                                       | 9             |
| Loki                                | Logs                                                | Docker Compose (local)                                                       | 9             |
| Grafana                             | Paneles y alertas sobre métricas, trazas y logs     | Docker Compose (local)                                                       | 9             |
| Testcontainers                      | PostgreSQL (y RabbitMQ) efímeros por suite de tests | Los crean los tests: en local y en GitHub Actions. **No** está en el Compose | 3             |
| ESLint y Prettier                   | Lint y formato                                      | Dependencias npm: en local y en CI                                           | 0             |
| GitHub Actions                      | CI: lint, tipos, tests y build                      | GitHub.com (runners estándar)                                                | 0             |
| Secret scanning con push protection | Bloquear secretos                                   | GitHub.com                                                                   | 0             |
| SonarQube Cloud                     | Quality gate en cada PR                             | Cloud (SaaS), lanzado desde GitHub Actions                                   | 1             |
| SonarQube for IDE                   | Las mismas reglas en el editor                      | Extensión del IDE (connected mode)                                           | 1             |
| Dependabot y CodeQL                 | Dependencias y análisis estático                    | GitHub.com                                                                   | 2             |
| Trivy                               | Escanear la imagen Docker                           | GitHub Actions (y CLI local opcional)                                        | 9             |
| k6                                  | Pruebas de carga                                    | CLI instalada en la máquina                                                  | 10            |
| Hosting del despliegue              | API, worker, relay, base y cola en modo test        | Cloud, por elegir: es el único posible gasto                                 | 9             |

Flujo de observabilidad (fase 9): la app usa el SDK de OpenTelemetry y envía todo por OTLP al **Collector**. Este manda las métricas a **Prometheus**, las trazas a **Tempo** y los logs a **Loki**, y **Grafana** consulta los tres. La app no habla directamente con ningún backend de observabilidad. Dónde vive la observabilidad del entorno desplegado se decide junto con el hosting.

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

| Herramienta                                                       | Versión                                         | Desde                                          |
| ----------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------- |
| [Git](https://git-scm.com/)                                       | Cualquiera reciente                             | Fase 0                                         |
| [Node.js](https://nodejs.org/)                                    | 24 LTS, fijado en `.nvmrc` (con nvm: `nvm use`) | Fase 0                                         |
| npm                                                               | 11 (incluido con Node)                          | Fase 0                                         |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Con Docker Compose v2                           | Fase 0 (Testcontainers lo usa desde la fase 3) |
| [Stripe CLI](https://docs.stripe.com/stripe-cli)                  | Se fijará al llegar a la fase                   | Fase 5                                         |
| [k6](https://grafana.com/docs/k6/latest/)                         | Se fijará al llegar a la fase                   | Fase 10                                        |

## Infraestructura local

`docker-compose.yaml` levanta solo las dependencias de larga vida para desarrollo. La aplicación Node.js corre fuera de Docker. Cada servicio entra en el Compose cuando llega su fase:

| Servicio         | Imagen                           | Puerto local                                    | Fase | Estado                     |
| ---------------- | -------------------------------- | ----------------------------------------------- | ---- | -------------------------- |
| `postgres`       | `postgres:18.1-alpine`           | `127.0.0.1:5432`                                | 3    | ✅ En el Compose           |
| `rabbitmq`       | `rabbitmq:4.1-management-alpine` | `127.0.0.1:5672` (AMQP), `127.0.0.1:15672` (UI) | 6    | ✅ En el Compose           |
| `otel-collector` | Por definir                      | Por definir                                     | 9    | ⏳ Se añadirá en la fase 9 |
| `prometheus`     | Por definir                      | Por definir                                     | 9    | ⏳ Se añadirá en la fase 9 |
| `tempo`          | Por definir                      | Por definir                                     | 9    | ⏳ Se añadirá en la fase 9 |
| `loki`           | Por definir                      | Por definir                                     | 9    | ⏳ Se añadirá en la fase 9 |
| `grafana`        | Por definir                      | Por definir                                     | 9    | ⏳ Se añadirá en la fase 9 |

Lo que **no** va en el Compose, a propósito:

- **Testcontainers:** cada suite de tests crea y destruye sus propios contenedores, para empezar siempre de una base limpia y no depender del estado del Compose.
- **SonarQube, CodeQL, Dependabot, secret scanning y Trivy:** corren en GitHub.com o en GitHub Actions.
- **Stripe CLI y k6:** son herramientas de línea de comandos que se ejecutan bajo demanda, no servicios.

Ver [Componentes y dónde viven](#componentes-y-dónde-viven) para el mapa completo. Los puertos solo escuchan en `localhost` y se pueden cambiar en `.env`.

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

```bash
npm ci               # Instala exactamente lo que fija package-lock.json (usar en clones limpios y en CI)
npm run dev          # Ejecuta src/main.ts con tsx y reinicia al guardar; no verifica tipos
npm run typecheck    # Verifica tipos de src/ y test/ con tsc, sin emitir archivos
npm test             # Ejecuta test/**/*.test.ts con el runner nativo de Node (node:test) vía tsx
npm run build        # Compila src/ a dist/ (JavaScript + source maps)
npm start            # Ejecuta la versión compilada: node dist/main.js
```

Para un solo archivo de test: `node --test test/ruta/archivo.test.ts`. Para filtrar por nombre: `node --test --test-name-pattern="texto" "test/**/*.test.ts"`.

| Ruta    | Contenido                                                     |
| ------- | ------------------------------------------------------------- |
| `src/`  | Código de la aplicación; el punto de entrada es `src/main.ts` |
| `test/` | Tests (`*.test.ts`)                                           |
| `dist/` | Salida de `npm run build`; no se versiona                     |

### Lint y formato

```bash
npm run lint           # ESLint sobre src/ y test/; cualquier warning también falla
npm run lint:fix       # Corrige lo que ESLint sabe arreglar solo
npm run format         # Prettier reescribe los archivos con el formato del proyecto
npm run format:check   # Prettier solo verifica (es lo que corre el CI)
npm run check          # typecheck + lint + format:check + test: lo mismo que el CI, en local
```

| Archivo            | Qué configura                                                                                                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `eslint.config.js` | ESLint (flat config): `@eslint/js` recommended + `typescript-eslint` `strictTypeChecked` y `stylisticTypeChecked`, con información de tipos (`projectService`); `eslint-config-prettier` al final |
| `.prettierrc.json` | Prettier: valores por defecto, salvo `printWidth: 100`                                                                                                                                            |
| `.prettierignore`  | Lo que Prettier no toca, además de lo de `.gitignore`                                                                                                                                             |
| `.editorconfig`    | UTF-8, LF, 2 espacios, para cualquier editor                                                                                                                                                      |
| `.gitattributes`   | Fuerza LF en el repo y en el checkout, también en Windows                                                                                                                                         |

**Reparto de responsabilidades:** Prettier decide el **formato** (espacios, comillas, saltos de línea) y ESLint decide la **corrección** (errores de lógica). `eslint-config-prettier` apaga las reglas de ESLint que opinarían sobre formato, para que no se peleen.

Reglas añadidas sobre los presets:

- `@typescript-eslint/switch-exhaustiveness-check`: un `switch` sobre una unión, como el estado de un pago, debe cubrir todos los casos. Un `default` no cuenta como cobertura.
- `@typescript-eslint/no-floating-promises`: toda promesa se espera o se maneja. Solo se exceptúan `test`, `it`, `describe` y `suite` de `node:test`.
- `eqeqeq`: siempre `===` y `!==`.

> **Windows:** con `core.autocrlf=true`, git convierte a CRLF al hacer checkout y `format:check` fallaría. `.gitattributes` lo evita. Si un clon anterior ya tiene archivos en CRLF, ejecutar una vez `git add --renormalize .`.

## Forma de trabajo

### Ciclo por pieza

1. Definir en una frase el comportamiento que se quiere.
2. Programar la versión mínima que corra.
3. Romperla con una prueba o un experimento.
4. Estudiar solo lo necesario para explicar lo observado: máximo 30 minutos antes de volver al código.
5. Corregir y dejar una prueba que lo demuestre.
6. Anotar en la [bitácora](#bitácora-de-aprendizaje) 3 líneas: qué falló, por qué y cómo se resolvió.

### Uso de IA

La primera versión de todo lo que trate de **concurrencia, transacciones y reintentos** la escribe el autor. Se delega la configuración y el código repetitivo, y se revisa. La IA también se usa para revisar el código y hacer preguntas sobre él.

### Práctica para entrevistas

Desde la fase 1, 30 minutos por semana: resolver un ejercicio sin IA y explicar en voz alta una decisión del código.

## Calidad y entrega

Objetivo: **US$0 en herramientas.** Repo público en GitHub y lo demás en planes gratuitos o en local. En repos públicos, los runners estándar de GitHub Actions son gratis, igual que code scanning y secret scanning en GitHub.com.

Para SonarQube se usa **Cloud**: es gratis para proyectos públicos, y el plan Free admite hasta 50k líneas privadas. En ese plan se analiza la rama principal y los pull requests dirigidos a ella. _(Planes consultados el 26 de noviembre de 2026.)_

| Desde la fase | Práctica y herramienta                                                       | Lista cuando                                                  |
| ------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 0             | Ramas cortas y pull requests hacia `main`, con plantilla y autorrevisión     | Todo cambio entra por PR                                      |
| 0             | ESLint, Prettier y verificación de tipos                                     | Un error detiene el CI                                        |
| 0             | GitHub Actions: lint, tipos, tests y build                                   | `main` exige los checks en verde                              |
| 0             | Secret scanning con push protection                                          | Está activo antes de tener claves                             |
| 1             | SonarQube Cloud (análisis desde CI) y SonarQube for IDE                      | El quality gate se revisa en cada PR                          |
| 2             | Cobertura enviada a SonarQube                                                | Las reglas de dominio tienen casos de éxito y de error        |
| 2             | ADRs cortos para las decisiones de diseño                                    | Cada ADR dice contexto, decisión y consecuencias              |
| 2             | Dependabot y CodeQL                                                          | Cada alerta se corrige o se justifica                         |
| 3             | Testcontainers y migraciones en CI                                           | Los tests crean una base limpia desde cero                    |
| 4             | Contrato OpenAPI                                                             | La documentación coincide con los endpoints                   |
| 9             | Trivy para escanear la imagen                                                | El CI falla ante hallazgos críticos con corrección disponible |
| 9             | OpenTelemetry Collector, Prometheus, Tempo, Loki y Grafana en Docker Compose | Se ven métricas, trazas y logs de un pago en Grafana          |
| 10            | k6 en local                                                                  | Se guarda el resultado base y se compara tras cada ajuste     |

Reglas:

- **Para no estancarse:** cada herramienta entra en su fase, con máximo una sesión para la configuración inicial. Si no queda, se anota como pendiente con fecha, sin dar por cumplido su criterio. **La protección de secretos no se pospone.**
- **Cobertura:** sirve para encontrar código sin probar, no como prueba de que funciona. No se escriben tests vacíos para subir el número.
- **CI en verde de verdad:** no se desactivan reglas, se omiten tests ni se usa `any` para pasar el CI; cualquier excepción requiere justificación escrita.
- **Despliegue:** todo se desarrolla en local. El hosting de la fase 9 es el posible gasto; antes de elegirlo, revisar su precio, fijar un tope y confirmar cómo apagarlo.

## Seguridad

Este repositorio es **público**.

- Nunca se versionan secretos, datos reales ni código o información de un empleador. `.env.example` contiene solo valores ficticios.
- Solo se usan claves de Stripe en modo test.
- No se registran secretos ni payloads sensibles en logs o trazas.
- Secret scanning con push protection activo en el repositorio remoto.

## Hoja de ruta

### Fase 0 — Arranque (semana 1)

- [ ] Crear el repo con TypeScript en modo strict, scripts de ejecución y verificación de tipos, y un primer test
- [ ] Levantar con `node:http` un `GET /health` y depurarlo con breakpoints

**Se aprende:** módulos, `package.json`, lockfile y la diferencia entre ejecutar TypeScript y verificar sus tipos.
**Lista cuando:** un clon limpio instala, prueba y arranca siguiendo este README.

### Fase 1 — API cruda en memoria (semana 2)

- [ ] `POST /payments` y `GET /payments/:id` sin framework
- [ ] Leer el body, validarlo y manejar errores
- [ ] `Idempotency-Key` y un cobro simulado con demora
- [ ] Experimentos: dos requests simultáneos, y un bucle pesado mientras se llama a `/health`

**Se aprende:** event loop, promesas, `async`/`await`, streams básicos y `unknown` frente a `any`. Observar qué pasa si hay un `await` entre revisar la clave y reservarla.
**Lista cuando:** los dos requests producen un solo cobro. Se puede explicar por qué el bucle congeló `/health` y qué se pierde al reiniciar.

### Fase 2 — Dominio y NestJS (semana 3)

- [ ] Migrar a NestJS: controller, service y DTOs validados en runtime
- [ ] `Money`, monedas permitidas y máquina de estados, incluidos `UNKNOWN` y `CANCELED`
- [ ] Interfaz `PaymentGateway` con un fake que apruebe, rechace y dé timeout

**Se aprende:** inyección de dependencias (comparada con .NET), decoradores, uniones discriminadas y que las interfaces de TypeScript no existen en runtime.
**Lista cuando:** hay tests para transiciones inválidas y un timeout queda en `UNKNOWN`, no en `FAILED`.

### Fase 3 — PostgreSQL (semanas 4–5)

- [ ] Migraciones para `payments`, `idempotency_keys` y `payment_events`
- [ ] Pool, queries parametrizadas y transacciones con un mismo client
- [ ] `UNIQUE` para idempotencia, hash del request y columna `version`
- [ ] Tests de integración contra una base real en Docker
- [ ] Experimentos: updates concurrentes y un client que no se libera

**Se aprende:** pool, rollback, `finally`, aislamiento y bloqueos.
**Lista cuando:** 20 requests con la misma clave crean un solo pago, y la idempotencia sobrevive un reinicio.

### Fase 4 — Stripe (semanas 6–7)

- [ ] Confirmar que se puede usar el entorno de pruebas; mientras tanto, seguir con el fake
- [ ] Implementar `StripePaymentGateway` y una página mínima con Elements
- [ ] Confirmar, probar 3D Secure, captura manual y cancelación
- [ ] Autenticar clientes de la API y validar que cada pago les pertenece
- [ ] Timeouts, claves de idempotencia hacia Stripe y monto definido por el backend

**Se aprende:** cancelación de I/O, mapeo de errores, secretos y configuración.
**Lista cuando:** funcionan aprobación, rechazo, 3D Secure y captura. Ninguna llamada a Stripe ocurre dentro de una transacción SQL.

### Fase 5 — Webhooks (semana 8)

- [ ] Verificar la firma con el body crudo
- [ ] Guardar en inbox y outbox en una transacción, y luego responder 2xx
- [ ] Probar con Stripe CLI: eventos duplicados, firma alterada y base caída

**Se aprende:** buffers, middleware y el ciclo de un request en NestJS.
**Lista cuando:** un duplicado se guarda una vez y un fallo al persistir no devuelve 2xx.

### Fase 6 — Outbox y worker (semanas 9–10)

- [ ] Relay que publique a RabbitMQ con publisher confirms
- [ ] Colas durables, mensajes persistentes, ack manual, reintentos limitados con jitter y DLQ
- [ ] Worker que actualice el estado una sola vez y soporte eventos desordenados
- [ ] Experimento: matar relay y worker antes y después de confirmar

**Se aprende:** procesos separados, concurrencia limitada, prefetch, señales y errores no manejados.
**Lista cuando:** al matar cualquiera de los dos no se pierden eventos ni se duplican efectos.

### Fase 7 — Ledger y reembolsos (semana 11)

- [ ] Cuentas y asientos append-only, balanceados por moneda
- [ ] Asiento de captura en la misma transacción que su cambio de estado
- [ ] Tabla `refunds` con reembolsos parciales, pendientes y fallidos
- [ ] Asiento compensatorio cuando el reembolso se confirme

**Se aprende:** invariantes, constraints y `bigint` frente a `number`, incluida su serialización.
**Lista cuando:** cada asiento cuadra, y reembolsos concurrentes no exceden lo capturado.

### Fase 8 — Reconciliación (semana 12)

- [ ] Job que compare estados, montos, reembolsos y asientos con Stripe
- [ ] Recuperar pagos en `UNKNOWN` o `PROCESSING`, con paginación y límite de concurrencia
- [ ] Registrar cada corrección y escalar lo ambiguo

**Se aprende:** scheduling, `Promise.allSettled`, rate limits e iteradores asíncronos.
**Lista cuando:** con los webhooks apagados, se hace un pago y el job recupera estado y ledger sin duplicarlos.

### Fase 9 — Producción (semana 13)

- [ ] Dockerfile multi-stage, y construcción y escaneo de la imagen en CI
- [ ] Instrumentar con OpenTelemetry: logs estructurados sin secretos (→ Loki), métricas (→ Prometheus) y trazas (→ Tempo), todo vía el Collector
- [ ] Una alerta en Grafana
- [ ] Health, readiness y graceful shutdown
- [ ] Desplegar API, worker, relay, base y cola, todavía en modo test

**Se aprende:** ciclo de vida del proceso, correlación asíncrona y apagado ordenado.
**Lista cuando:** se puede seguir un pago desde el request hasta el ledger y desplegar un cambio sin perder trabajo.

### Fase 10 — Fallos y carga (semana 14)

- [ ] Prueba de carga y medición de latencia p95, errores y retraso del event loop
- [ ] Provocar: pool agotado, cola caída, Stripe lento y fuga de memoria en una rama aparte (Stripe simulado en carga)
- [ ] Escribir un runbook corto por cada fallo

**Se aprende:** profiling, heap snapshots y backpressure.
**Lista cuando:** cada fallo se diagnostica con evidencia y se verifica la recuperación.

## Sistema implementado

El sistema está terminado cuando cumple esto en el entorno desplegado, en modo test:

- [ ] Un pago recorre creación, 3D Secure si aplica, autorización, captura y reembolso
- [ ] Los duplicados y reinicios no repiten cobros ni asientos
- [ ] La reconciliación recupera webhooks perdidos
- [ ] El ledger cuadra por moneda
- [ ] El CI pasa, se puede observar un pago completo y los runbooks están probados

## Primera sesión

1. Crear el repo e instalar Node.js LTS.
2. Configurar TypeScript en modo strict.
3. Escribir `GET /health` con `node:http`.
4. Poner un breakpoint dentro del handler y seguir un request.
5. Agregar un test y hacer el primer commit.

## Bitácora de aprendizaje

Qué falló, por qué y cómo se resolvió. Una entrada de 3 líneas por hallazgo.

<!--
### AAAA-MM-DD · Fase N · Título corto
- **Qué falló:**
- **Por qué:**
- **Cómo se resolvió (test que lo cubre):**
-->

_Sin entradas todavía._
