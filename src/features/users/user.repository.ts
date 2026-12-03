import { getDatabaseClient } from "../../database/database.ts";
import type { Currency } from "../../enums/currency.enum.ts";
import { hashPasswordAsync } from "../../helpers/hash.helper.ts";
import { sqlErrorToResult } from "../../helpers/sqlError.helper.ts";
import type { Result } from "../../interfaces/result.interface.ts";
import { createUserSqlErrorMap } from "./createUser.constraint.ts";
import type { CreateUserDto } from "./createUser.dto.ts";
import { createUserErrorCatalog } from "./createUser.error.ts";
import type { CreateUserRequest } from "./createUser.request.ts";
import { validateCreateUser } from "./createUser.validator.ts";

const CREATE_USER_QUERY = "SELECT * FROM create_user_with_account($1, $2, $3, $4, $5)";

interface CreateUserRow {
    user_id: string;
    account_id: string;
    currency_code: Currency;
    account_created_at: Date;
    user_created_at: Date;
}

export class UserRepository {
    public async createUserAsync(
        createUserRequest: CreateUserRequest,
    ): Promise<Result<CreateUserDto>> {
        const validationErrors = validateCreateUser(createUserRequest);

        if (validationErrors.length > 0) {
            return {
                success: false,
                data: null,
                errors: validationErrors,
                message: "Could not create user.",
            };
        }

        // El hash va antes de pedir el client: no se retiene una conexión mientras se calcula.
        const passwordHash = await hashPasswordAsync(createUserRequest.password);
        const dbClient = await getDatabaseClient();

        try {
            const result = await dbClient.query<CreateUserRow>(CREATE_USER_QUERY, [
                createUserRequest.name,
                createUserRequest.lastName,
                createUserRequest.email,
                passwordHash,
                createUserRequest.currency,
            ]);

            const row = result.rows[0];
            if (row === undefined) {
                throw new Error("create_user_with_account returned no rows");
            }

            return {
                success: true,
                data: {
                    userId: row.user_id,
                    accountId: row.account_id,
                    currency: row.currency_code,
                    accountCreatedAt: row.account_created_at,
                    userCreatedAt: row.user_created_at,
                },
                errors: [],
                message: "User created successfully.",
            };
        } catch (error) {
            const failure = sqlErrorToResult(
                error,
                createUserSqlErrorMap,
                createUserErrorCatalog,
                createUserRequest,
            );

            if (failure !== undefined) {
                return failure;
            }

            throw error;
        } finally {
            dbClient.release();
        }
    }

    /*public async createPayment(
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
    }*/
}
