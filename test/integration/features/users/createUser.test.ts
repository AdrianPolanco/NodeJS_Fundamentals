import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GenericContainer, Wait, type StartedTestContainer } from "testcontainers";
import type { CreateUserRequest } from "../../../../src/features/users/createUser.request.ts";
import { createUserSqlErrorMap } from "../../../../src/features/users/createUser.constraint.ts";
import { sqlErrorToResult } from "../../../../src/helpers/sqlError.helper.ts";
import {
    CreateUserError,
    createUserErrorCatalog,
} from "../../../../src/features/users/createUser.error.ts";

const POSTGRES_IMAGE = "postgres:18.1-alpine";
const POSTGRES_PORT = 5432;
const CREDENTIAL = "test";
const POSTGRES_READY_LOG = /database system is ready to accept connections/;
const SQL_SCRIPTS = ["creation.sql", "create_user_with_account.sql"];
const CALL = "SELECT * FROM create_user_with_account($1, $2, $3, $4, $5)";

// database.ts crea el Pool al importarse: se carga después de configurar el entorno.
const loadModules = async () => ({
    database: await import("../../../../src/database/database.ts"),
    repository: await import("../../../../src/features/users/user.repository.ts"),
});

const validInput: CreateUserRequest = {
    name: "Ana",
    lastName: "Prueba",
    email: "ana@example.test",
    password: "fake-password",
    currency: "DOP",
};

describe("createUserAsync integration", () => {
    let container: StartedTestContainer;
    let modules: Awaited<ReturnType<typeof loadModules>>;

    before(async () => {
        container = await new GenericContainer(POSTGRES_IMAGE)
            .withExposedPorts(POSTGRES_PORT)
            .withEnvironment({
                POSTGRES_DB: CREDENTIAL,
                POSTGRES_USER: CREDENTIAL,
                POSTGRES_PASSWORD: CREDENTIAL,
            })
            .withWaitStrategy(Wait.forLogMessage(POSTGRES_READY_LOG, 2))
            .start();

        process.env.POSTGRES_HOST = container.getHost();
        process.env.POSTGRES_PORT = String(container.getMappedPort(POSTGRES_PORT));
        process.env.POSTGRES_DB = CREDENTIAL;
        process.env.POSTGRES_USER = CREDENTIAL;
        process.env.POSTGRES_PASSWORD = CREDENTIAL;
        process.env.SALT_ROUNDS = "4";

        modules = await loadModules();

        for (const script of SQL_SCRIPTS) {
            const url = new URL(`../../../../src/database/sql/${script}`, import.meta.url);
            await modules.database.pool.query(await readFile(url, "utf8"));
        }
    });

    after(async () => {
        await modules.database.pool.end();
        await container.stop();
    });

    const create = (input: CreateUserRequest) =>
        new modules.repository.UserRepository().createUserAsync(input);

    const countRows = async (table: "users" | "accounts") => {
        const result = await modules.database.pool.query<{ total: string }>(
            `SELECT count(*) AS total FROM ${table}`,
        );
        return result.rows[0]?.total;
    };

    it("createUserAsync_validInput_createsUserAndAccount", async () => {
        const result = await create(validInput);

        assert.equal(result.success, true);
        assert.ok(result.data?.userId);
        assert.ok(result.data.accountId);
        assert.equal(result.data.currency, "DOP");
        assert.equal(await countRows("users"), "1");
        assert.equal(await countRows("accounts"), "1");
    });

    it("createUserAsync_duplicateEmail_returnsEmailTaken", async () => {
        const result = await create(validInput);

        assert.equal(result.errors?.[0]?.code, CreateUserError.EmailTaken);
        assert.equal(await countRows("users"), "1");
    });

    // Se llama a la función directamente: el validador impediría llegar a estos constraints.
    const databaseCases = [
        {
            name: "createUserWithAccount_unknownCurrency_leavesNoUser",
            input: { ...validInput, email: "b@example.test", currency: "XXX" },
            expected: CreateUserError.UnsupportedCurrency,
        },
        {
            name: "createUserWithAccount_invalidEmail_returnsEmailInvalid",
            input: { ...validInput, email: "invalid" },
            expected: CreateUserError.EmailInvalid,
        },
    ];

    for (const { name, input, expected } of databaseCases) {
        it(name, async () => {
            await assert.rejects(
                modules.database.pool.query(CALL, [
                    input.name,
                    input.lastName,
                    input.email,
                    "fake-hash",
                    input.currency,
                ]),
                (error: unknown) => {
                    const result = sqlErrorToResult(
                        error,
                        createUserSqlErrorMap,
                        createUserErrorCatalog,
                        input,
                    );
                    assert.equal(result?.errors?.[0]?.code, expected);
                    return true;
                },
            );
            assert.equal(await countRows("users"), "1");
        });
    }
});
