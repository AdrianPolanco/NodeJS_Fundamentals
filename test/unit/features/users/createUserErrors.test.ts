import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DatabaseError } from "pg";
import { createUserSqlErrorMap } from "../../../../src/features/users/createUser.constraint.ts";
import type { CreateUserRequest } from "../../../../src/features/users/createUser.request.ts";
import { sqlErrorToResult } from "../../../../src/helpers/sqlError.helper.ts";
import {
    CreateUserError,
    createUserErrorCatalog,
} from "../../../../src/features/users/createUser.error.ts";
import { validateCreateUser } from "../../../../src/features/users/createUser.validator.ts";

const validInput: CreateUserRequest = {
    name: "Ana",
    lastName: "Prueba",
    email: "ana@example.test",
    password: "fake-password",
    currency: "DOP",
};

function databaseError(fields: Partial<DatabaseError>): DatabaseError {
    return Object.assign(new DatabaseError("fake", 0, "error"), fields);
}

function translate(error: unknown) {
    return sqlErrorToResult(error, createUserSqlErrorMap, createUserErrorCatalog, validInput);
}

describe("validateCreateUser", () => {
    it("validateCreateUser_validInput_returnsNoErrors", () => {
        assert.deepEqual(validateCreateUser(validInput), []);
    });

    it("validateCreateUser_unknownCurrency_returnsCurrencyErrorWithValue", () => {
        const [error] = validateCreateUser({ ...validInput, currency: "XXX" });

        assert.equal(error?.field, "currency");
        assert.equal(error.code, CreateUserError.UnsupportedCurrency);
        assert.equal(error.value, "XXX");
    });

    it("validateCreateUser_passwordOverByteLimit_doesNotEchoPassword", () => {
        const [error] = validateCreateUser({ ...validInput, password: "ñ".repeat(37) });

        assert.equal(error?.code, CreateUserError.PasswordTooLong);
        assert.equal("value" in error, false);
    });
});

describe("sqlErrorToResult", () => {
    it("sqlErrorToResult_emailConstraint_returnsEmailTaken", () => {
        const result = translate(databaseError({ code: "23505", constraint: "uq_users_email" }));

        assert.equal(result?.success, false);
        assert.equal(result.errors?.[0]?.code, CreateUserError.EmailTaken);
        assert.equal(result.errors[0].field, "email");
    });

    it("sqlErrorToResult_notNullColumn_returnsMatchingField", () => {
        const result = translate(databaseError({ code: "23502", column: "last_name" }));

        assert.equal(result?.errors?.[0]?.field, "lastName");
    });

    it("sqlErrorToResult_unknownConstraint_returnsUndefined", () => {
        assert.equal(translate(databaseError({ code: "23505", constraint: "other" })), undefined);
        assert.equal(translate(databaseError({ constraint: "constructor" })), undefined);
    });

    it("sqlErrorToResult_nonDatabaseError_returnsUndefined", () => {
        assert.equal(translate(new Error("network")), undefined);
    });
});
