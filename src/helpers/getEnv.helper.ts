import type { EnvConfig } from "../interfaces/config.interface.ts";

// Lista declarativa de variables obligatorias. Añadir una variable es una línea aquí.
const REQUIRED_ENV_VARS = [
    "PORT",
    "POSTGRES_HOST",
    "POSTGRES_DB",
    "POSTGRES_USER",
    "POSTGRES_PASSWORD",
    "POSTGRES_PORT",
    "POSTGRES_TIMEOUT",
    "RABBITMQ_USER",
    "RABBITMQ_PASSWORD",
    "RABBITMQ_PORT",
    "RABBITMQ_UI_PORT",
    "RABBITMQ_HOST",
    "RABBITMQ_TIMEOUT",
    "HTTPS",
    "SALT_ROUNDS",
] as const;

type RequiredEnvVar = (typeof REQUIRED_ENV_VARS)[number];
type RawEnv = Record<RequiredEnvVar, string>;

const MIN_PORT = 1;
const MAX_PORT = 65535;

const MISSING_ENV_MESSAGE = "Missing required environment variables";
const INVALID_PORT_MESSAGE = "Invalid port in environment variable";

/**
 * Lee la configuración del entorno. Recibe el origen como parámetro para poder
 * probarla sin mutar process.env.
 */
export function getEnv(source: NodeJS.ProcessEnv = process.env): EnvConfig {
    const raw = readRequiredEnv(source);

    return {
        PORT: parsePort("PORT", raw.PORT),
        HTTPS: raw.HTTPS === "true",
        POSTGRES: {
            POSTGRES_HOST: raw.POSTGRES_HOST,
            POSTGRES_DB: raw.POSTGRES_DB,
            POSTGRES_USER: raw.POSTGRES_USER,
            POSTGRES_PASSWORD: raw.POSTGRES_PASSWORD,
            POSTGRES_PORT: parsePort("POSTGRES_PORT", raw.POSTGRES_PORT),
            POSTGRES_TIMEOUT: Number(raw.POSTGRES_TIMEOUT),
        },
        RABBITMQ: {
            RABBITMQ_USER: raw.RABBITMQ_USER,
            RABBITMQ_PASSWORD: raw.RABBITMQ_PASSWORD,
            RABBITMQ_PORT: parsePort("RABBITMQ_PORT", raw.RABBITMQ_PORT),
            RABBITMQ_UI_PORT: parsePort("RABBITMQ_UI_PORT", raw.RABBITMQ_UI_PORT),
            RABBITMQ_HOST: raw.RABBITMQ_HOST,
            RABBITMQ_TIMEOUT: parsePort("RABBITMQ_TIMEOUT", raw.RABBITMQ_TIMEOUT),
        },
        SALT_ROUNDS: Number(raw.SALT_ROUNDS),
    };
}

/** Devuelve todas las variables obligatorias o lanza listando las que faltan. Una cadena vacía cuenta como ausente. */
function readRequiredEnv(source: NodeJS.ProcessEnv): RawEnv {
    const missing: RequiredEnvVar[] = [];
    const values = {} as RawEnv;

    for (const name of REQUIRED_ENV_VARS) {
        const value = source[name];
        if (value) {
            values[name] = value;
        } else {
            missing.push(name);
        }
    }

    if (missing.length > 0) {
        throw new Error(`${MISSING_ENV_MESSAGE}: ${missing.join(", ")}`);
    }

    return values;
}

/** Convierte un puerto a número. No registra el valor: solo el nombre de la variable. */
function parsePort(name: RequiredEnvVar, raw: string): number {
    const port = Number(raw);

    if (!Number.isInteger(port) || port < MIN_PORT || port > MAX_PORT) {
        throw new Error(`${INVALID_PORT_MESSAGE} ${name}`);
    }

    return port;
}
