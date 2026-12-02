CREATE OR REPLACE FUNCTION create_user_with_account(
    p_name VARCHAR(100),
    p_last_name VARCHAR(100),
    p_email VARCHAR(100),
    p_password_hash VARCHAR(255),
    p_currency_code CHAR(3)
)
RETURNS TABLE (
    user_id UUID,
    account_id UUID,
    currency_code CHAR(3),
    account_created_at TIMESTAMP,
    user_created_at TIMESTAMP
) 
LANGUAGE plpgsql 
AS $$
DECLARE
    v_user_id UUID;
    v_account_id UUID;
    v_user_created_at TIMESTAMP;
    v_account_created_at TIMESTAMP;
BEGIN

    INSERT INTO users(name, last_name, email, password_hash) VALUES(p_name, p_last_name, p_email, p_password_hash)
    RETURNING id, created_at INTO v_user_id, v_user_created_at;

    INSERT INTO accounts(user_id, currency_code) VALUES(v_user_id, p_currency_code)
    RETURNING id, created_at INTO v_account_id, v_account_created_at;

    RETURN QUERY SELECT v_user_id, v_account_id, p_currency_code, v_account_created_at, v_user_created_at;

END;
$$;


SELECT * FROM create_user_with_account('John', 'Doe', 'john.doe@example.com', 'hashed_password', 'USD');