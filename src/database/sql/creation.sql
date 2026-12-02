
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    balance DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

    CONSTRAINT chk_balance CHECK (balance >= 0.00)
);

DROP TABLE payments;
DROP TABLE accounts;
DROP TABLE users;

CREATE TABLE currencies (
    code CHAR(3) PRIMARY KEY
);

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    origin_account_id UUID REFERENCES accounts(id) ON DELETE NO ACTION,
    destination_account_id UUID REFERENCES accounts(id) ON DELETE NO ACTION,
    amount DECIMAL(18, 2) NOT NULL,
    currency_code CHAR(3) REFERENCES currencies(code),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

GO;

INSERT INTO currencies (code) VALUES ('USD'), ('EUR'), ('DOP');