import type { ErrorKind } from "../constants/errorKind.constant.ts";

export interface Result<T, TField extends string = string> {
    success: boolean;
    data?: T | null;
    errors?: ValidationError<TField>[];
    message?: string;
}

export interface PaginatedResult<T> {
    success: boolean;
    data?: T[];
    totalCount?: number;
    page?: number;
    pageSize?: number;
    message?: string;
    errors?: ValidationError[];
}

export interface ValidationError<TField extends string = string> {
    field: TField;
    code: string;
    kind: ErrorKind;
    message: string;
    sensitive?: boolean;
    value?: unknown;
}
