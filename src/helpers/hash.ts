import bcrypt from "bcrypt";

export async function hashPasswordAsync(password: string): Promise<string> {
        if (Buffer.byteLength(password, 'utf8') > 72) {
            throw new Error('Password exceeds bcrypt limit');
        }

        const salt = await bcrypt.genSalt(Number(process.env.SALT_ROUNDS));
    
        return await bcrypt.hash(password, salt);
}

export async function comparePasswordAsync(password: string, hash: string): Promise<boolean> {
    return await bcrypt.compare(password, hash);
}