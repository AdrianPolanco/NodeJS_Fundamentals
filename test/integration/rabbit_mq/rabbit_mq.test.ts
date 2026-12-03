import { after, before, describe, it } from "node:test";
import type { RabbitMQConfig } from "../../../src/interfaces/config.interface.ts";
import { GenericContainer, Wait, type StartedTestContainer } from "testcontainers";
import { connectToRabbitMQ, verifyRabbitMQConnection } from "../../../src/rabbit_mq/rabbitMq.ts";
import assert from "assert";
import { once } from "node:events";

const RABBITMQ_IMAGE = "rabbitmq:4.1-alpine";
const RABBITMQ_AMQP_PORT = 5672;
const RABBITMQ_UI_PORT = 15672;
const RABBITMQ_USER = "test";
const RABBITMQ_PASSWORD = "test";
const RABBITMQ_READY_LOG = /Server startup complete/;
const RABBITMQ_TIMEOUT_MS = 10_000;

describe("RabbitMQ Integration Tests", () => {
    let rabbitMqConfig: RabbitMQConfig;
    let rabbitMqContainer: StartedTestContainer;

    const MISSING_QUEUE = "queue-that-does-not-exist";
    const CLOSE_TIMEOUT_MS = 5_000;
    const NOT_FOUND_CODE = 404;

    before(async () => {
        rabbitMqContainer = await new GenericContainer(RABBITMQ_IMAGE)
            .withExposedPorts(RABBITMQ_AMQP_PORT)
            .withEnvironment({
                RABBITMQ_DEFAULT_USER: RABBITMQ_USER,
                RABBITMQ_DEFAULT_PASS: RABBITMQ_PASSWORD,
            })
            .withWaitStrategy(Wait.forLogMessage(RABBITMQ_READY_LOG))
            .start();

        // El puerto del host es aleatorio: la configuración sale del contenedor, no de .env.
        rabbitMqConfig = {
            RABBITMQ_USER,
            RABBITMQ_PASSWORD,
            RABBITMQ_HOST: rabbitMqContainer.getHost(),
            RABBITMQ_PORT: rabbitMqContainer.getMappedPort(RABBITMQ_AMQP_PORT),
            RABBITMQ_UI_PORT,
            RABBITMQ_TIMEOUT: RABBITMQ_TIMEOUT_MS,
        };
    });

    it("verifyRabbitMQConnection_runningContainer_reportsSuccess", async () => {
        const result = await verifyRabbitMQConnection(rabbitMqConfig);
        const con = await connectToRabbitMQ(rabbitMqConfig);
        await con.connection.close();
        assert.equal(result.isSuccessful, true);
    });

    it("channelError_serverClosesChannel_closesConnection", async (t) => {
        // Mock that replaces the "error" method of console to prevent actual logging during the test
        const errorLog = t.mock.method(console, "error", () => {
            return;
        });
        const { connection, channel } = await connectToRabbitMQ(rabbitMqConfig);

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
