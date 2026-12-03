export interface CreateUserRequest {
    name: string;
    lastName: string;
    email: string;
    password: string;
    currency: string;
}

const REQUEST_FIELDS = ["name", "lastName", "email", "password", "currency"] as const;

/** Los tipos no existen en ejecución: comprueba la forma del JSON recibido. */
export function isCreateUserRequest(value: unknown): value is CreateUserRequest {
    if (typeof value !== "object" || value === null) {
        return false;
    }

    const record = value as Record<string, unknown>;

    return REQUEST_FIELDS.every((field) => typeof record[field] === "string");
}
