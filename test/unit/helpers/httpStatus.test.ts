import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { HttpStatus } from "../../../src/constants/httpStatus.constant.ts";
import {
    CreateUserError,
    createUserErrorCatalog,
} from "../../../src/features/users/createUser.error.ts";
import type { CreateUserRequest } from "../../../src/features/users/createUser.request.ts";
import { toHttpStatus } from "../../../src/helpers/httpStatus.helper.ts";
import { invalidField, validationFailure } from "../../../src/helpers/invalidField.helper.ts";

const input: CreateUserRequest = {
    name: "Ana",
    lastName: "Prueba",
    email: "ana@example.test",
    password: "fake-password",
    currency: "DOP",
};

const failureWith = (...codes: (typeof CreateUserError)[keyof typeof CreateUserError][]) =>
    validationFailure(codes.map((code) => invalidField(createUserErrorCatalog, code, input)));

describe("toHttpStatus", () => {
    it("toHttpStatus_success_returnsGivenStatus", () => {
        assert.equal(toHttpStatus({ success: true }, HttpStatus.Created), HttpStatus.Created);
    });

    it("toHttpStatus_validationError_returnsBadRequest", () => {
        const result = failureWith(CreateUserError.UnsupportedCurrency);

        assert.equal(toHttpStatus(result), HttpStatus.BadRequest);
    });

    it("toHttpStatus_emailTakenAmongOthers_returnsConflict", () => {
        const result = failureWith(CreateUserError.NameRequired, CreateUserError.EmailTaken);

        assert.equal(toHttpStatus(result), HttpStatus.Conflict);
    });

    it("toHttpStatus_failureWithoutErrors_returnsInternalServerError", () => {
        assert.equal(toHttpStatus({ success: false }), HttpStatus.InternalServerError);
    });
});
