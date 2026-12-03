import type { Currency } from "../../enums/currency.enum.ts";

export interface CreateUserDto {
    userId: string;
    accountId: string;
    currency: Currency;
    accountCreatedAt: Date;
    userCreatedAt: Date;
}
