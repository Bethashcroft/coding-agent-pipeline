CREATE TABLE IF NOT EXISTS eval_runs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  label TEXT NOT NULL,
  code_version VARCHAR(80) NOT NULL,
  settings JSON NOT NULL,
  scripted BOOLEAN NOT NULL,
  ending VARCHAR(40) NULL,
  reason MEDIUMTEXT NULL,
  started_at DATETIME(3) NOT NULL,
  finished_at DATETIME(3) NULL
);

CREATE TABLE IF NOT EXISTS task_runs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  eval_run_id INT NULL,
  task VARCHAR(200) NOT NULL,
  scripted BOOLEAN NOT NULL,
  ending VARCHAR(40) NULL,
  reason MEDIUMTEXT NULL,
  branch VARCHAR(200) NULL,
  diff MEDIUMTEXT NULL,
  started_at DATETIME(3) NOT NULL,
  finished_at DATETIME(3) NULL,
  FOREIGN KEY (eval_run_id) REFERENCES eval_runs (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS agent_turns (
  id INT AUTO_INCREMENT PRIMARY KEY,
  task_run_id INT NOT NULL,
  loop_number INT NOT NULL,
  agent VARCHAR(40) NOT NULL,
  model VARCHAR(80) NOT NULL,
  instructions TEXT NOT NULL,
  handoff JSON NOT NULL,
  outcome VARCHAR(40) NULL,
  started_at DATETIME(3) NOT NULL,
  finished_at DATETIME(3) NULL,
  FOREIGN KEY (task_run_id) REFERENCES task_runs (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS model_calls (
  id INT AUTO_INCREMENT PRIMARY KEY,
  agent_turn_id INT NOT NULL,
  step_number INT NOT NULL,
  reply MEDIUMTEXT NOT NULL,
  stop_reason VARCHAR(40) NULL,
  input_tokens INT NOT NULL,
  cache_write_tokens INT NOT NULL,
  cache_read_tokens INT NOT NULL,
  output_tokens INT NOT NULL,
  cost_in_dollars DECIMAL(14, 8) NOT NULL,
  duration_ms INT NOT NULL,
  FOREIGN KEY (agent_turn_id) REFERENCES agent_turns (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS tool_calls (
  id INT AUTO_INCREMENT PRIMARY KEY,
  model_call_id INT NOT NULL,
  position INT NOT NULL,
  tool VARCHAR(80) NOT NULL,
  input JSON NOT NULL,
  output MEDIUMTEXT NOT NULL,
  failed BOOLEAN NOT NULL,
  duration_ms INT NOT NULL,
  FOREIGN KEY (model_call_id) REFERENCES model_calls (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS check_runs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  task_run_id INT NOT NULL,
  loop_number INT NOT NULL,
  kind VARCHAR(20) NOT NULL,
  passed BOOLEAN NOT NULL,
  passed_count INT NULL,
  failed_count INT NULL,
  skipped_count INT NULL,
  output MEDIUMTEXT NOT NULL,
  created_at DATETIME(3) NOT NULL,
  FOREIGN KEY (task_run_id) REFERENCES task_runs (id) ON DELETE CASCADE
);
