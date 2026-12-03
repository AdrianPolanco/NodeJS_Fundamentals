import type { ErrorKind } from "../constants/errorKind.constant.ts";

export interface ErrorDefinition<TField extends string> {
    field: TField;
    message: string;
    kind: ErrorKind;
    /** El valor recibido no debe devolverse ni registrarse. */
    sensitive?: boolean;
}

/** Detalle de cada código de dominio. No sabe nada de SQL. */
export type ErrorCatalog<TCode extends string, TInput extends object> = Readonly<
    Record<TCode, ErrorDefinition<keyof TInput & string>>
>;

/** Adaptador: lo único que conoce nombres de constraints y columnas. */
export interface SqlErrorMap<TCode extends string> {
    constraints: Readonly<Record<string, TCode>>;
    requiredColumns: Readonly<Record<string, TCode>>;
}
