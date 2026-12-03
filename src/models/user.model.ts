import type { Account } from "./account.model.ts";

export interface User {
    id: string;
    name: string;
    lastName: string;
    email: string;
    passwordHash: string;
    createdAt: Date;
    enabled: boolean;
    accounts: Account[];
}
