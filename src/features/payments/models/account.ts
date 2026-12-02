import type { Payment } from "./payment.ts";

export type Account = {
    id: string;
    userId: string;
    balance: number;
    createdAt: Date;
    enabled: boolean;
    payments: Payment[];
}