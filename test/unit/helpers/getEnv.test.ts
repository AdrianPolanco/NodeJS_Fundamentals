import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getEnv } from "../../../src/helpers/getEnv.helper.ts";

export const validEnv: NodeJS.ProcessEnv = {
    PORT: "3000",
    HTTPS: "true",
    POSTGRES_HOST: "localhost",
    POSTGRES_DB: "payments",
    POSTGRES_USER: "payments",
    POSTGRES_PASSWORD: "change-me-local-only",
    POSTGRES_PORT: "5432",
    POSTGRES_TIMEOUT: "10000",
    RABBITMQ_USER: "payments",
    RABBITMQ_PASSWORD: "change-me-local-only",
    RABBITMQ_PORT: "5672",
    RABBITMQ_UI_PORT: "15672",
    RABBITMQ_HOST: "localhost",
    RABBITMQ_TIMEOUT: "10000",
    SALT_ROUNDS: "10",
};

describe("getEnv", () => {
    it("getEnv_allVariablesPresent_returnsConfigWithNumericPorts", () => {
        const config = getEnv(validEnv);

        assert.equal(config.PORT, 3000);
        assert.equal(config.POSTGRES.POSTGRES_HOST, "localhost");
        assert.equal(config.POSTGRES.POSTGRES_PORT, 5432);
        assert.equal(config.RABBITMQ.RABBITMQ_PORT, 5672);
        assert.equal(config.RABBITMQ.RABBITMQ_UI_PORT, 15672);
    });

    it("getEnv_severalVariablesMissing_throwsListingEachMissingName", () => {
        const partial: NodeJS.ProcessEnv = { ...validEnv };
        delete partial.POSTGRES_HOST;
        delete partial.RABBITMQ_USER;

        assert.throws(() => getEnv(partial), {
            message: "Missing required environment variables: POSTGRES_HOST, RABBITMQ_USER",
        });
    });

    it("getEnv_emptyStringValue_treatedAsMissing", () => {
        assert.throws(() => getEnv({ ...validEnv, POSTGRES_PASSWORD: "" }), {
            message: "Missing required environment variables: POSTGRES_PASSWORD",
        });
    });

    it("getEnv_nonNumericPort_throwsNamingTheVariable", () => {
        assert.throws(() => getEnv({ ...validEnv, POSTGRES_PORT: "abc" }), {
            message: "Invalid port in environment variable POSTGRES_PORT",
        });
    });

    it("getEnv_portOutOfRange_throwsNamingTheVariable", () => {
        assert.throws(() => getEnv({ ...validEnv, RABBITMQ_UI_PORT: "70000" }), {
            message: "Invalid port in environment variable RABBITMQ_UI_PORT",
        });
    });

    it("getEnv_fractionalPort_throws", () => {
        assert.throws(
            () => getEnv({ ...validEnv, PORT: "3000.5" }),
            /Invalid port in environment variable PORT/,
        );
    });
});
