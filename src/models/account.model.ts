import type { Payment } from "./payment.model.ts";

export interface Account {
    id: string;
    userId: string;
    balance: number;
    createdAt: Date;
    enabled: boolean;
    payments: Payment[];
}
