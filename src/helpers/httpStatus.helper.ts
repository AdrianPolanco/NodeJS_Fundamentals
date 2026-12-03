import { ErrorKind } from "../constants/errorKind.constant.ts";
import { HttpStatus } from "../constants/httpStatus.constant.ts";
import type { Result } from "../interfaces/result.interface.ts";

const STATUS_BY_KIND: Readonly<Record<ErrorKind, HttpStatus>> = {
    [ErrorKind.Validation]: HttpStatus.BadRequest,
    [ErrorKind.Unauthorized]: HttpStatus.Unauthorized,
    [ErrorKind.Forbidden]: HttpStatus.Forbidden,
    [ErrorKind.NotFound]: HttpStatus.NotFound,
    [ErrorKind.Conflict]: HttpStatus.Conflict,
    [ErrorKind.BusinessRule]: HttpStatus.UnprocessableContent,
};

/** Si hay errores de varias categorías, gana la primera de esta lista. */
const KIND_PRIORITY: readonly ErrorKind[] = [
    ErrorKind.Unauthorized,
    ErrorKind.Forbidden,
    ErrorKind.NotFound,
    ErrorKind.Conflict,
    ErrorKind.BusinessRule,
    ErrorKind.Validation,
];

export function toHttpStatus<T, TField extends string>(
    result: Result<T, TField>,
    successStatus: HttpStatus = HttpStatus.Ok,
): HttpStatus {
    if (result.success) {
        return successStatus;
    }

    const kind = KIND_PRIORITY.find((candidate) =>
        result.errors?.some((error) => error.kind === candidate),
    );

    // Un fallo sin errores clasificados es un bug nuestro, no del cliente.
    return kind === undefined ? HttpStatus.InternalServerError : STATUS_BY_KIND[kind];
}
