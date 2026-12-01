import { after, before, describe, it } from "node:test";
import type { RabbitMQConfig } from "../../../src/interfaces/config.ts";
import { GenericContainer, type StartedTestContainer } from "testcontainers";
import dotenv from "dotenv";
import { getEnv } from "../../../src/helpers/getEnv.ts";
import { connectToRabbitMQ, verifyRabbitMQConnection } from "../../../src/rabbit_mq/rabbitMq.ts";
import assert from "assert";
import { once } from "node:events";

describe("RabbitMQ Integration Tests", () => {
    let rabbitMqConfig: RabbitMQConfig;
    let rabbitMqContainer: StartedTestContainer;

    const MISSING_QUEUE = "queue-that-does-not-exist";
    const CLOSE_TIMEOUT_MS = 5_000;
    const NOT_FOUND_CODE = 404;

    before(async () => {
        dotenv.config();
        rabbitMqConfig = {
            RABBITMQ_USER: process.env.RABBITMQ_USER ?? "payments",
            RABBITMQ_PASSWORD: process.env.RABBITMQ_PASSWORD ?? "payments",
            RABBITMQ_HOST: process.env.RABBITMQ_HOST ?? "localhost",
            RABBITMQ_PORT: Number(process.env.RABBITMQ_PORT ?? "5672"),
            RABBITMQ_UI_PORT: Number(process.env.RABBITMQ_UI_PORT ?? "15672"),
            RABBITMQ_TIMEOUT: Number(process.env.RABBITMQ_TIMEOUT ?? "10000"),
        };
        rabbitMqContainer = await new GenericContainer("rabbitmq:4.1-alpine")
            .withExposedPorts(rabbitMqConfig.RABBITMQ_PORT)
            .withEnvironment({
                RABBITMQ_DEFAULT_USER: rabbitMqConfig.RABBITMQ_USER,
                RABBITMQ_DEFAULT_PASS: rabbitMqConfig.RABBITMQ_PASSWORD,
            })
            .start();
    });

    it("should start a RabbitMQ container and verify connection", async () => {
        const result = await verifyRabbitMQConnection(rabbitMqConfig);
        const con = await connectToRabbitMQ(rabbitMqConfig);
        await con.connection.close();
        assert.equal(result.isSuccessful, true);
    });

    it("channelError_serverClosesChannel_closesConnection", async (t) => {
        // Mock that replaces the "error" method of console to prevent actual logging during the test
        const errorLog = t.mock.method(console, "error", () => { return;});
        const { connection, channel } = await connectToRabbitMQ(getEnv().RABBITMQ);

        // Subscribe to the "close" event of the connection and set a timeout to avoid hanging tests
        // The once function returns a promise that resolves when the "close" event is emitted or rejects if the timeout is reached
        const closed = once(connection, "close", {
            signal: AbortSignal.timeout(CLOSE_TIMEOUT_MS),
        });

        // Trigger a channel error by checking a non-existent queue
        await assert.rejects(() => channel.checkQueue(MISSING_QUEUE), { code: NOT_FOUND_CODE });
        // Wait for the connection to close after the channel error and the promise to resolve or reject based on the timeout
        await closed;

        // Assert that the error log was called with the expected message
        assert.equal(errorLog.mock.calls[0]?.arguments[0], "RabbitMQ channel error:");
    });

    after(async () => {
        await rabbitMqContainer.stop();
    });
});
