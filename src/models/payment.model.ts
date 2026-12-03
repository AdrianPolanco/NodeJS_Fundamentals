import type { Currency } from "../enums/currency.enum.ts";

export interface Payment {
    id: string;
    originAccountId: string;
    destinationAccountId: string;
    amount: number;
    currency: Currency;
    createdAt: Date;
}
