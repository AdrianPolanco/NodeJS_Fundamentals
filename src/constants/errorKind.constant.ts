/** Categoría del error en términos de dominio: no sabe nada de HTTP. */
export const ErrorKind = {
    Validation: "VALIDATION",
    Unauthorized: "UNAUTHORIZED",
    Forbidden: "FORBIDDEN",
    NotFound: "NOT_FOUND",
    Conflict: "CONFLICT",
    BusinessRule: "BUSINESS_RULE",
} as const;

export type ErrorKind = (typeof ErrorKind)[keyof typeof ErrorKind];
