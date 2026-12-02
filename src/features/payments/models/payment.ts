import type { Currency } from "./currency.enum.ts";

export type Payment = {
    id: string;
    originAccountId: string;
    destinationAccountId: string;
    amount: number;
    currency: Currency;
    createdAt: Date;
}