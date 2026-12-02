import type { Client } from "pg";
import type { User } from "./models/user.ts";
import { getDatabaseClient } from "../../database/database.ts";
import { hashPasswordAsync } from "../../helpers/hash.ts";

class Repository {
    public constructor() {}

    public async createUserAsync(name: string, lastName: string, email: string, password: string): Promise<User> {
        const dbClient = await getDatabaseClient();
        const passwordHash = await hashPasswordAsync(password);

        const result = await dbClient.query(
            "INSERT INTO users (name, last_name, email, password_hash) VALUES ($1, $2, $3, $4)",
            [name, lastName, email, passwordHash]
        );
        
        const user: User = {
            id: result.rows[0].id,
            name: result.rows[0].name,
            lastName: result.rows[0].last_name,
            email: result.rows[0].email,
            passwordHash: result.rows[0].password_hash,
            createdAt: result.rows[0].created_at,
            enabled: result.rows[0].enabled,
            accounts: []
        }

        return user;
    }

    public async createPayment(
        userId: string,
        amount: number,
        currency: string,
        status: string
    ): Promise<void> {
        const query = `
            INSERT INTO payments (user_id, amount, currency, status)
            VALUES ($1, $2, $3, $4)
        `;
        await this.dbClient.query(query, [userId, amount, currency, status]);
    }
}