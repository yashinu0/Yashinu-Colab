CREATE TABLE execution_results (
    id BIGSERIAL PRIMARY KEY,
    execution_id BIGINT NOT NULL UNIQUE,
    stdout TEXT,
    stderr TEXT,
    exit_code INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_results_execution FOREIGN KEY (execution_id) REFERENCES executions(id) ON DELETE CASCADE
);
