export interface Result<T> {
    success: boolean;
    data?: T;
    errors?: ValidationError[];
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

export interface ValidationError {
    field: string;
    message: string;
    sensitive?: boolean;
    value?: any;
}