import type { IncomingMessage, ServerResponse } from "node:http";
import type { HttpStatus } from "../constants/httpStatus.constant.ts";

const MAX_BODY_LENGTH = 10_000;

/** Devuelve undefined si el cuerpo no es JSON válido o es demasiado grande. */
export async function readJsonBody(req: IncomingMessage): Promise<unknown> {
    req.setEncoding("utf8");
    let body = "";

    for await (const chunk of req) {
        body += String(chunk);
        if (body.length > MAX_BODY_LENGTH) {
            return undefined;
        }
    }

    try {
        return JSON.parse(body) as unknown;
    } catch {
        return undefined;
    }
}

export function sendJson(res: ServerResponse, status: HttpStatus, payload: unknown): void {
    res.statusCode = status;
    res.end(JSON.stringify(payload));
}
