export interface EnvConfig {
    POSTGRES: PostgresConfig;
    RABBITMQ: RabbitMQConfig;
    PORT: number;
    HTTPS: boolean;
    PRIVATE_KEY_PATH?: string;
    CERTIFICATE_PATH?: string;
    SALT_ROUNDS: number;
}

export interface PostgresConfig {
    POSTGRES_HOST: string;
    POSTGRES_DB: string;
    POSTGRES_USER: string;
    POSTGRES_PASSWORD: string;
    POSTGRES_PORT: number;
    POSTGRES_TIMEOUT: number;
}

export interface RabbitMQConfig {
    RABBITMQ_USER: string;
    RABBITMQ_PASSWORD: string;
    RABBITMQ_HOST: string;
    RABBITMQ_PORT: number;
    RABBITMQ_UI_PORT: number;
    RABBITMQ_TIMEOUT: number;
}
