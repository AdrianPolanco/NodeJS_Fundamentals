import { after, before, describe, it } from "node:test";
import { GenericContainer, type StartedTestContainer } from "testcontainers";
import "dotenv/config";
import type { PostgresConfig } from "../../../src/interfaces/config.ts";
import { verifyDatabaseConnection } from "../../../src/database/database.ts";
import assert from "node:assert";

describe("Database Integration Tests", () => {
    let postgresContainer: StartedTestContainer;
    let postgresConfig: PostgresConfig;

    before(async () => {
        postgresConfig = {
            POSTGRES_DB: process.env.POSTGRES_DB ?? "test",
            POSTGRES_USER: process.env.POSTGRES_USER ?? "test",
            POSTGRES_PASSWORD: process.env.POSTGRES_PASSWORD ?? "test",
            POSTGRES_HOST: process.env.POSTGRES_HOST ?? "localhost",
            POSTGRES_PORT: parseInt(process.env.POSTGRES_PORT ?? "5432", 10),
            POSTGRES_TIMEOUT: parseInt(process.env.POSTGRES_TIMEOUT ?? "10000", 10),
        };

        postgresContainer = await new GenericContainer("postgres:18.1-alpine")
            .withExposedPorts(5432)
            .withEnvironment({
                POSTGRES_DB: postgresConfig.POSTGRES_DB,
                POSTGRES_USER: postgresConfig.POSTGRES_USER,
                POSTGRES_PASSWORD: postgresConfig.POSTGRES_PASSWORD,
            })
            .start();
    });

    it("should start a PostgreSQL container and verify connection", async () => {
        const result = await verifyDatabaseConnection();

        assert.equal(result.isSuccessful, true);
    });

    after(async () => {
        await postgresContainer.stop();
    });
});
