CREATE TABLE executions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    language VARCHAR(20) NOT NULL,
    source_code TEXT NOT NULL,
    stdin TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    execution_time_ms INTEGER,
    k8s_job_name VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT fk_executions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_executions_user ON executions(user_id);
CREATE INDEX idx_executions_status ON executions(status);
