import { ErrorKind } from "../../constants/errorKind.constant.ts";
import type { ErrorCatalog } from "../../types/errorTranslation.type.ts";
import type { CreateUserRequest } from "./createUser.request.ts";

export const CreateUserError = {
    NameRequired: "NAME_REQUIRED",
    NameTooLong: "NAME_TOO_LONG",
    LastNameRequired: "LAST_NAME_REQUIRED",
    LastNameTooLong: "LAST_NAME_TOO_LONG",
    EmailRequired: "EMAIL_REQUIRED",
    EmailTooLong: "EMAIL_TOO_LONG",
    EmailTaken: "EMAIL_TAKEN",
    EmailInvalid: "EMAIL_INVALID",
    PasswordRequired: "PASSWORD_REQUIRED",
    PasswordTooLong: "PASSWORD_TOO_LONG",
    UnsupportedCurrency: "UNSUPPORTED_CURRENCY",
} as const;

export type CreateUserErrorCode = (typeof CreateUserError)[keyof typeof CreateUserError];

export const createUserErrorCatalog: ErrorCatalog<CreateUserErrorCode, CreateUserRequest> = {
    [CreateUserError.NameRequired]: {
        kind: ErrorKind.Validation,
        field: "name",
        message: "El nombre es obligatorio.",
    },
    [CreateUserError.NameTooLong]: {
        kind: ErrorKind.Validation,
        field: "name",
        message: "El nombre es demasiado largo.",
    },
    [CreateUserError.LastNameRequired]: {
        kind: ErrorKind.Validation,
        field: "lastName",
        message: "El apellido es obligatorio.",
    },
    [CreateUserError.LastNameTooLong]: {
        kind: ErrorKind.Validation,
        field: "lastName",
        message: "El apellido es demasiado largo.",
    },
    [CreateUserError.EmailRequired]: {
        kind: ErrorKind.Validation,
        field: "email",
        message: "El email es obligatorio.",
        sensitive: true,
    },
    [CreateUserError.EmailTooLong]: {
        kind: ErrorKind.Validation,
        field: "email",
        message: "El email es demasiado largo.",
        sensitive: true,
    },
    [CreateUserError.EmailInvalid]: {
        kind: ErrorKind.Validation,
        field: "email",
        message: "El email no es válido.",
        sensitive: true,
    },
    [CreateUserError.EmailTaken]: {
        kind: ErrorKind.Conflict,
        field: "email",
        message: "El email ya está registrado.",
        sensitive: true,
    },
    [CreateUserError.PasswordRequired]: {
        kind: ErrorKind.Validation,
        field: "password",
        message: "La contraseña es obligatoria.",
        sensitive: true,
    },
    [CreateUserError.PasswordTooLong]: {
        kind: ErrorKind.Validation,
        field: "password",
        message: "La contraseña es demasiado larga.",
        sensitive: true,
    },
    [CreateUserError.UnsupportedCurrency]: {
        kind: ErrorKind.Validation,
        field: "currency",
        message: "Moneda no soportada.",
    },
};
