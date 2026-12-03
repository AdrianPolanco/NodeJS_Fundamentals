import { verifyDatabaseConnection } from "../database/database.ts";
import { verifyRabbitMQConnection } from "../rabbit_mq/rabbitMq.ts";
import { getEnv } from "./getEnv.helper.ts";

enum DependencyType {
    CRITICAL = "critical",
    NON_CRITICAL = "non-critical",
    OPERATIONAL = "operational",
}

interface Dependency {
    key: string;
    type: DependencyType;
    status: HealthCheckStatus.HEALTHY | HealthCheckStatus.UNHEALTHY;
    error: string | undefined;
}

enum HealthCheckStatus {
    HEALTHY = "healthy",
    UNHEALTHY = "unhealthy",
    DEGRADED = "degraded",
}

interface HealthCheckResult {
    status: HealthCheckStatus;
    dependencies: Dependency[];
}

function getDependency(
    key: string,
    type: DependencyType,
    isSuccessful: boolean,
    error: Error | undefined,
): Dependency {
    return {
        key,
        type,
        status: isSuccessful ? HealthCheckStatus.HEALTHY : HealthCheckStatus.UNHEALTHY,
        error: error?.message,
    };
}

function determineOverallStatus(dependencies: Dependency[]): HealthCheckStatus {
    if (
        dependencies.some(
            (dep) =>
                dep.type === DependencyType.CRITICAL && dep.status === HealthCheckStatus.UNHEALTHY,
        )
    ) {
        return HealthCheckStatus.UNHEALTHY;
    }

    if (
        dependencies.some(
            (dep) =>
                dep.type === DependencyType.NON_CRITICAL &&
                dep.status === HealthCheckStatus.UNHEALTHY,
        )
    ) {
        return HealthCheckStatus.DEGRADED;
    }

    return HealthCheckStatus.HEALTHY;
}

export async function healthCheck(): Promise<HealthCheckResult> {
    const envConfig = getEnv();
    const [dbResult, rabbitMQResult] = await Promise.all([
        verifyDatabaseConnection(),
        verifyRabbitMQConnection(envConfig.RABBITMQ),
    ]);

    const dependencies: Dependency[] = [
        getDependency("database", DependencyType.CRITICAL, dbResult.isSuccessful, dbResult.error),
        getDependency(
            "rabbitmq",
            DependencyType.CRITICAL,
            rabbitMQResult.isSuccessful,
            rabbitMQResult.error,
        ),
    ];

    const overallStatus = determineOverallStatus(dependencies);

    return {
        status: overallStatus,
        dependencies,
    };
}
