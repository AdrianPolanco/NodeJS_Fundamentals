import { after, before, describe, it } from "node:test";
import { GenericContainer, Wait, type StartedTestContainer } from "testcontainers";
import assert from "node:assert";

const POSTGRES_IMAGE = "postgres:18.1-alpine";
const POSTGRES_CONTAINER_PORT = 5432;
const POSTGRES_DB = "test";
const POSTGRES_USER = "test";
const POSTGRES_PASSWORD = "test";
// Postgres imprime este mensaje dos veces: al inicializar y al arrancar el servidor definitivo.
const POSTGRES_READY_LOG = /database system is ready to accept connections/;
const POSTGRES_READY_LOG_TIMES = 2;

// database.ts crea su Pool al importarse, leyendo process.env en ese momento.
// Por eso se importa dentro de before(), después de apuntar el entorno al contenedor.
const loadDatabaseModule = () => import("../../../src/database/database.ts");

describe("Database Integration Tests", () => {
    let postgresContainer: StartedTestContainer;
    let database: Awaited<ReturnType<typeof loadDatabaseModule>>;

    before(async () => {
        postgresContainer = await new GenericContainer(POSTGRES_IMAGE)
            .withExposedPorts(POSTGRES_CONTAINER_PORT)
            .withEnvironment({
                POSTGRES_DB,
                POSTGRES_USER,
                POSTGRES_PASSWORD,
            })
            .withWaitStrategy(Wait.forLogMessage(POSTGRES_READY_LOG, POSTGRES_READY_LOG_TIMES))
            .start();

        // El puerto del host es aleatorio: hay que preguntárselo al contenedor.
        process.env.POSTGRES_HOST = postgresContainer.getHost();
        process.env.POSTGRES_PORT = String(
            postgresContainer.getMappedPort(POSTGRES_CONTAINER_PORT),
        );
        process.env.POSTGRES_DB = POSTGRES_DB;
        process.env.POSTGRES_USER = POSTGRES_USER;
        process.env.POSTGRES_PASSWORD = POSTGRES_PASSWORD;

        database = await loadDatabaseModule();
    });

    it("verifyDatabaseConnection_runningContainer_reportsSuccess", async () => {
        const result = await database.verifyDatabaseConnection();

        assert.equal(result.isSuccessful, true);
    });

    after(async () => {
        await database.pool.end();
        await postgresContainer.stop();
    });
});
