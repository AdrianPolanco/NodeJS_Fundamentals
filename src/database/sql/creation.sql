
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    CONSTRAINT uq_users_email UNIQUE(email)
);

CREATE TABLE currencies (
    code CHAR(3) PRIMARY KEY
);

CREATE TABLE accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    balance DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    currency_code CHAR(3) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_balance CHECK (balance >= 0.00),
    CONSTRAINT fk_accounts_currency FOREIGN KEY (currency_code) REFERENCES currencies(code),
    CONSTRAINT fk_accounts_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    origin_account_id UUID REFERENCES accounts(id) ON DELETE NO ACTION,
    destination_account_id UUID REFERENCES accounts(id) ON DELETE NO ACTION,
    amount DECIMAL(18, 2) NOT NULL,
    currency_code CHAR(3) REFERENCES currencies(code) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_amount CHECK (amount > 0.00),
    CONSTRAINT chk_not_same_account CHECK (origin_account_id <> destination_account_id),
    CONSTRAINT fk_payments_currency FOREIGN KEY (currency_code) REFERENCES currencies(code),
    CONSTRAINT fk_payments_origin_account FOREIGN KEY (origin_account_id) REFERENCES accounts(id),
    CONSTRAINT fk_payments_destination_account FOREIGN KEY (destination_account_id) REFERENCES accounts(id)
);



INSERT INTO currencies (code) VALUES ('USD'), ('DOP');