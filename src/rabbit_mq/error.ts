const CONNECT_TIMEOUT_MESSAGE = "RabbitMQ connection timeout";

export const RABBITMQ_STAGE = {
    CONNECTION: "connection",
    CHANNEL: "channel",
} as const;

export type RabbitMQStage = (typeof RABBITMQ_STAGE)[keyof typeof RABBITMQ_STAGE];

export class RabbitMQError extends Error {
    override readonly name = "RabbitMQError";
    readonly stage: RabbitMQStage;

    constructor(stage: RabbitMQStage, cause: unknown) {
        super(`RabbitMQ failed at stage: ${stage}`, { cause });
        this.stage = stage;
    }
}

export function isConnectionTimeout(error: unknown): boolean {
    return (
        error instanceof RabbitMQError &&
        error.stage === RABBITMQ_STAGE.CONNECTION &&
        error.cause instanceof Error &&
        error.cause.message === CONNECT_TIMEOUT_MESSAGE
    );
}
