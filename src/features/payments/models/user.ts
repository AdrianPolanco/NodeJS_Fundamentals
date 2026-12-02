import type { Account } from "./account.ts";

export type User = {
    id: string;
    name: string;
    lastName: string;
    email: string;
    passwordHash: string;
    createdAt: Date;
    enabled: boolean;
    accounts: Account[];
}