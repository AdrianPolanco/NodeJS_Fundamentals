import type { RabbitMQConfig } from "../interfaces/config.interface.ts";
import amqp from "amqplib";
import { RABBITMQ_STAGE, RabbitMQError } from "./error.ts";

//Preeliminary functions to open a connection and create a channel.
async function openConnection(rabbitMQConfig: RabbitMQConfig) {
    try {
        return await amqp.connect(
            {
                username: rabbitMQConfig.RABBITMQ_USER,
                password: rabbitMQConfig.RABBITMQ_PASSWORD,
                hostname: rabbitMQConfig.RABBITMQ_HOST,
                port: rabbitMQConfig.RABBITMQ_PORT,
            },
            { timeout: rabbitMQConfig.RABBITMQ_TIMEOUT },
        );
    } catch (error) {
        throw new RabbitMQError(RABBITMQ_STAGE.CONNECTION, error);
    }
}

export async function verifyRabbitMQConnection(
    rabbitMQConfig: RabbitMQConfig,
): Promise<{ isSuccessful: boolean; error?: RabbitMQError }> {
    const connection = await openConnection(rabbitMQConfig);
    let isSuccessful;
    try {
        const channel = await connection.createChannel();
        await channel.close();
        isSuccessful = true;
        return { isSuccessful };
    } catch (error: unknown) {
        const rabbitMQError = new RabbitMQError(RABBITMQ_STAGE.CHANNEL, error);
        return { isSuccessful: false, error: rabbitMQError };
    } finally {
        await connection.close();
    }
}

export async function connectToRabbitMQ(rabbitMQConfig: RabbitMQConfig) {
    const connection = await openConnection(rabbitMQConfig);
    try {
        const channel = await connection.createChannel();

        channel.on("error", (err) => {
            console.error("RabbitMQ channel error:", err);
            connection.close().catch((closeErr: unknown) => {
                console.error("Error closing RabbitMQ connection after channel error:", closeErr);
            });
        });

        return { connection, channel };
    } catch (error) {
        throw new RabbitMQError(RABBITMQ_STAGE.CHANNEL, error);
    }
}
