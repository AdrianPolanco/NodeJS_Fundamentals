import { Currency } from "../../enums/currency.enum.ts";
import { invalidField } from "../../helpers/invalidField.helper.ts";
import { isEnumValue } from "../../helpers/isEnumValue.helper.ts";
import type { ValidationError } from "../../interfaces/result.interface.ts";
import type { CreateUserRequest } from "./createUser.request.ts";
import {
    CreateUserError,
    createUserErrorCatalog,
    type CreateUserErrorCode,
} from "./createUser.error.ts";

const MAX_TEXT_LENGTH = 100;
const MAX_PASSWORD_BYTES = 72; // Límite de bcrypt
// Mismo patrón que el constraint chk_email.
const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

/** Validaciones previas a la base de datos. Devuelve todos los errores encontrados. */
export function validateCreateUser(
    input: CreateUserRequest,
): ValidationError<keyof CreateUserRequest>[] {
    const codes: CreateUserErrorCode[] = [];

    const checkText = (
        value: string,
        required: CreateUserErrorCode,
        tooLong: CreateUserErrorCode,
    ): void => {
        if (value.trim() === "") {
            codes.push(required);
        } else if (value.length > MAX_TEXT_LENGTH) {
            codes.push(tooLong);
        }
    };

    checkText(input.name, CreateUserError.NameRequired, CreateUserError.NameTooLong);
    checkText(input.lastName, CreateUserError.LastNameRequired, CreateUserError.LastNameTooLong);
    checkText(input.email, CreateUserError.EmailRequired, CreateUserError.EmailTooLong);

    const hasEmailTextError =
        codes.includes(CreateUserError.EmailRequired) ||
        codes.includes(CreateUserError.EmailTooLong);
    if (!hasEmailTextError && !EMAIL_PATTERN.test(input.email)) {
        codes.push(CreateUserError.EmailInvalid);
    }

    if (input.password === "") {
        codes.push(CreateUserError.PasswordRequired);
    } else if (Buffer.byteLength(input.password, "utf8") > MAX_PASSWORD_BYTES) {
        codes.push(CreateUserError.PasswordTooLong);
    }

    if (!isEnumValue(Currency, input.currency)) {
        codes.push(CreateUserError.UnsupportedCurrency);
    }

    return codes.map((code) => invalidField(createUserErrorCatalog, code, input));
}
