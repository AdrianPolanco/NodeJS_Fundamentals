import type { Result, ValidationError } from "../interfaces/result.interface.ts";
import type { ErrorCatalog } from "../types/errorTranslation.type.ts";

/** Única forma de construir un ValidationError, venga de una validación previa o de SQL. */
export function invalidField<TCode extends string, TInput extends object>(
    catalog: ErrorCatalog<TCode, TInput>,
    code: TCode,
    input: TInput,
): ValidationError<keyof TInput & string> {
    const { field, message, kind, sensitive = false } = catalog[code];

    return {
        field,
        code,
        kind,
        message,
        sensitive,
        ...(sensitive ? {} : { value: input[field] }),
    };
}

export function validationFailure<TField extends string>(
    errors: ValidationError<TField>[],
): Result<never, TField> {
    return { success: false, errors };
}
