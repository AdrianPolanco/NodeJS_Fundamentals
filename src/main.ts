import http from "node:http";
import https, { type ServerOptions } from "node:https";
import "dotenv/config";
import { healthCheck } from "./helpers/healthCheck.helper.ts";
import { readFileSync } from "node:fs";
import { createUserEndpoint } from "./features/users/createUser.endpoint.ts";
import { isCreateUserRequest } from "./features/users/createUser.request.ts";
import { HttpStatus } from "./constants/httpStatus.constant.ts";
import { readJsonBody, sendJson } from "./helpers/http.helper.ts";
import { toHttpStatus } from "./helpers/httpStatus.helper.ts";

const { HTTPS, PRIVATE_KEY_PATH, CERTIFICATE_PATH } = process.env;

function readTlsOptions(): ServerOptions {
    if (!PRIVATE_KEY_PATH || !CERTIFICATE_PATH) {
        throw new Error("PRIVATE_KEY_PATH and CERTIFICATE_PATH must be configured");
    }

    try {
        return {
            key: readFileSync(PRIVATE_KEY_PATH, "utf8"),
            cert: readFileSync(CERTIFICATE_PATH, "utf8"),
        };
    } catch (error) {
        throw new Error("Error reading key or certificate files", { cause: error });
    }
}

const requestListener = async (req: http.IncomingMessage, res: http.ServerResponse) => {
    const { method, url } = req;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Access-Control-Allow-Methods", "GET");

    if (method === "GET" && url === "/health") {
        const result = await healthCheck();

        res.statusCode = 200;
        res.end(JSON.stringify(result));

        return;
    }

    if (method === "POST" && url === "/users") {
        const body = await readJsonBody(req);

        if (!isCreateUserRequest(body)) {
            sendJson(res, HttpStatus.BadRequest, { error: "Bad Request" });
            return;
        }

        // Lo inesperado se propaga a handleRequest, que responde 500.
        const result = await createUserEndpoint(body);
        sendJson(res, toHttpStatus(result, HttpStatus.Created), result);
        return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ error: "Not Found" }));
};

// node:http no espera promesas: sin este catch, un rechazo tumbaría el proceso.
const handleRequest = (req: http.IncomingMessage, res: http.ServerResponse): void => {
    requestListener(req, res).catch((error: unknown) => {
        console.error("Request failed.", error);
        res.statusCode = 500;
        res.end(JSON.stringify({ error: "Internal Server Error" }));
    });
};

const server =
    HTTPS === "true"
        ? https.createServer(readTlsOptions(), handleRequest)
        : http.createServer(handleRequest);

const PORT = Number(process.env.PORT ?? 3000);

server.listen(PORT, () => {
    console.log(
        `Server running at ${HTTPS === "true" ? "https" : "http"}://localhost:${PORT.toString()}/`,
    );
});
