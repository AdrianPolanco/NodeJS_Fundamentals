import { DatabaseError } from "pg";
import { SqlState } from "../constants/sqlState.constant.ts";
import type { Result } from "../interfaces/result.interface.ts";
import type { ErrorCatalog, SqlErrorMap } from "../types/errorTranslation.type.ts";
import { invalidField, validationFailure } from "./invalidField.helper.ts";

export function toErrorCode<TCode extends string>(
    error: unknown,
    map: SqlErrorMap<TCode>,
): TCode | undefined {
    if (!(error instanceof DatabaseError)) {
        return undefined;
    }

    if (error.constraint !== undefined) {
        return lookup(map.constraints, error.constraint);
    }

    if (error.code === SqlState.NotNullViolation && error.column !== undefined) {
        return lookup(map.requiredColumns, error.column);
    }

    return undefined;
}

/** Devuelve undefined si el error no es esperado: quien llama debe relanzarlo. */
export function sqlErrorToResult<TCode extends string, TInput extends object>(
    error: unknown,
    map: SqlErrorMap<TCode>,
    catalog: ErrorCatalog<TCode, TInput>,
    input: TInput,
): Result<never, keyof TInput & string> | undefined {
    const code = toErrorCode(error, map);

    return code === undefined ? undefined : validationFailure([invalidField(catalog, code, input)]);
}

function lookup<TCode extends string>(
    source: Readonly<Record<string, TCode>>,
    key: string,
): TCode | undefined {
    return Object.hasOwn(source, key) ? source[key] : undefined;
}
