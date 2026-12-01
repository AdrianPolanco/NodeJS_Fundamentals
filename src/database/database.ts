import { Client, Pool } from "pg";

const pool = new Pool({
    host: process.env.POSTGRES_HOST,
    database: process.env.POSTGRES_DB,
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    port: Number(process.env.POSTGRES_PORT ?? "5432"),
    connectionTimeoutMillis: Number(process.env.POSTGRES_TIMEOUT ?? "10000"),
});

// Preeliminary function to get a database client from the pool
// It'll change when using NestJS, but for now it's a simple function to get a client from the pool
export async function getDatabaseClient(): Promise<Client> {
    try {
        const client = await pool.connect();
        return client;
    } catch (error) {
        console.error("Error connecting to the database:", error);
        throw error;
    }
}

export async function verifyDatabaseConnection(): Promise<{
    isSuccessful: boolean;
    error?: Error;
}> {
    try {
        const client = await getDatabaseClient();
        await client.query("SELECT 1");
        await client.end();
        return { isSuccessful: true };
    } catch (error) {
        console.error("Error verifying database connection:", error);
        return { isSuccessful: false, error: error as Error };
    }
}
