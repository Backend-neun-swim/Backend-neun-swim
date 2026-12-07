-- Neun Swimming Registration System: skema awal

CREATE TABLE app_user (
    id            BIGSERIAL PRIMARY KEY,
    google_sub    VARCHAR(64)  NOT NULL UNIQUE,
    email         VARCHAR(255) NOT NULL UNIQUE,
    name          VARCHAR(255) NOT NULL,
    picture_url   TEXT,
    role          VARCHAR(20)  NOT NULL DEFAULT 'USER',
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    last_login_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE SEQUENCE registration_number_seq START 1;

CREATE TABLE registration (
    id               BIGSERIAL PRIMARY KEY,
    reg_number       VARCHAR(32)  NOT NULL UNIQUE,
    user_id          BIGINT       NOT NULL REFERENCES app_user (id),
    participant_name VARCHAR(150) NOT NULL,
    birth_date       DATE         NOT NULL,
    gender           VARCHAR(10)  NOT NULL,
    phone            VARCHAR(30)  NOT NULL,
    address          TEXT         NOT NULL,
    program          VARCHAR(20)  NOT NULL,
    swim_level       VARCHAR(20)  NOT NULL,
    emergency_name   VARCHAR(150) NOT NULL,
    emergency_phone  VARCHAR(30)  NOT NULL,
    medical_notes    TEXT,
    fee_amount       BIGINT       NOT NULL,
    status           VARCHAR(20)  NOT NULL,
    payment_deadline TIMESTAMPTZ  NOT NULL,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    paid_at          TIMESTAMPTZ
);

CREATE INDEX idx_registration_user    ON registration (user_id);
CREATE INDEX idx_registration_status  ON registration (status, payment_deadline);
CREATE INDEX idx_registration_created ON registration (created_at DESC);

-- Satu pembayaran per pendaftaran; order_id Midtrans = nomor pendaftaran.
CREATE TABLE payment (
    id               BIGSERIAL PRIMARY KEY,
    registration_id  BIGINT       NOT NULL UNIQUE REFERENCES registration (id),
    order_id         VARCHAR(50)  NOT NULL UNIQUE,
    snap_token       VARCHAR(100),
    redirect_url     TEXT,
    gross_amount     BIGINT       NOT NULL,
    status           VARCHAR(30)  NOT NULL DEFAULT 'pending',
    payment_type     VARCHAR(50),
    transaction_id   VARCHAR(100),
    raw_notification TEXT,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
