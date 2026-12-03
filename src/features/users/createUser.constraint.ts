import type { SqlErrorMap } from "../../types/errorTranslation.type.ts";
import type { CreateUserRequest } from "./createUser.request.ts";
import { CreateUserError, type CreateUserErrorCode } from "../users/createUser.error.ts";

// 1. Nombres de campo para ValidationError.field.
//    satisfies: cada valor debe existir en CreateUserInput; as const: conserva el literal.
export const CreateUserConstraints = {
    Name: "name",
    LastName: "lastName",
    Email: "email",
    Password: "password",
    CurrencyCode: "currency",
} as const satisfies Record<string, keyof CreateUserRequest>;

// 2. Nombres tal como existen en creation.sql.
const DatabaseConstraint = {
    EmailUnique: "uq_users_email",
    EmailFormat: "chk_email",
    AccountCurrencyForeignKey: "fk_accounts_currency",
} as const;

const DatabaseColumn = {
    Name: "name",
    LastName: "last_name",
    Email: "email",
    PasswordHash: "password_hash",
    CurrencyCode: "currency_code",
} as const;

// 3. Traducción: nombre en la base de datos -> código de error propio.
export const createUserSqlErrorMap: SqlErrorMap<CreateUserErrorCode> = {
    constraints: {
        [DatabaseConstraint.EmailUnique]: CreateUserError.EmailTaken,
        [DatabaseConstraint.EmailFormat]: CreateUserError.EmailInvalid,
        [DatabaseConstraint.AccountCurrencyForeignKey]: CreateUserError.UnsupportedCurrency,
    },
    requiredColumns: {
        [DatabaseColumn.Name]: CreateUserError.NameRequired,
        [DatabaseColumn.LastName]: CreateUserError.LastNameRequired,
        [DatabaseColumn.Email]: CreateUserError.EmailRequired,
        [DatabaseColumn.PasswordHash]: CreateUserError.PasswordRequired,
        [DatabaseColumn.CurrencyCode]: CreateUserError.UnsupportedCurrency,
    },
};
