import type { Result } from "../../interfaces/result.interface.ts";
import type { CreateUserDto } from "./createUser.dto.ts";
import type { CreateUserRequest } from "./createUser.request.ts";
import { UserRepository } from "./user.repository.ts";

export const createUserEndpoint = async (
    request: CreateUserRequest,
): Promise<Result<CreateUserDto>> => {
    const userRepository = new UserRepository();
    const result = await userRepository.createUserAsync(request);
    return result;
};
