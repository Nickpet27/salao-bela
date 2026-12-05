CREATE TABLE IF NOT EXISTS usuarios (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS perfis (
  id_perfil INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  nome VARCHAR(100) NOT NULL,
  perfil ENUM('admin', 'usuario') NOT NULL DEFAULT 'usuario',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES usuarios(user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS profissionais (
  id_profissional INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  especialidade VARCHAR(100) NOT NULL,
  telefone VARCHAR(30) NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS servicos (
  id_servico INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  descricao VARCHAR(400) NOT NULL,
  preco DECIMAL(9,2) NOT NULL CHECK (preco >= 0),
  duracao SMALLINT NOT NULL CHECK (duracao BETWEEN 15 AND 480),
  ativo BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS agendamentos (
  id_agendamento INT AUTO_INCREMENT PRIMARY KEY,
  id_profissional INT NOT NULL,
  id_servico INT NOT NULL,
  user_id INT NOT NULL,
  data_agendamento DATE NOT NULL,
  horario TIME NOT NULL,
  duracao_min SMALLINT NOT NULL,
  status ENUM('agendado', 'concluido', 'cancelado') NOT NULL DEFAULT 'agendado',
  FOREIGN KEY (id_profissional) REFERENCES profissionais(id_profissional),
  FOREIGN KEY (id_servico) REFERENCES servicos(id_servico),
  FOREIGN KEY (user_id) REFERENCES usuarios(user_id),
  INDEX agenda_profissional (id_profissional, data_agendamento),
  UNIQUE (id_agendamento, user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS avaliacoes (
  id_avaliacao INT AUTO_INCREMENT PRIMARY KEY,
  id_agendamento INT NOT NULL UNIQUE,
  user_id INT NOT NULL,
  nota TINYINT NOT NULL CHECK (nota BETWEEN 1 AND 5),
  comentario VARCHAR(500) NOT NULL,
  FOREIGN KEY (id_agendamento, user_id) REFERENCES agendamentos(id_agendamento, user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessoes (
  token_hash CHAR(64) PRIMARY KEY,
  user_id INT NOT NULL,
  expira_em DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES usuarios(user_id),
  INDEX (expira_em)
) ENGINE=InnoDB;
