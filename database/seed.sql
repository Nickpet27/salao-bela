-- Execute uma vez, depois de criar as tabelas. Dados fictícios.
INSERT INTO profissionais (nome, especialidade, telefone) VALUES
('Marina Costa', 'Cortes e finalização', '(11) 0000-0001'),
('Lívia Santos', 'Beleza e cuidados', '(11) 0000-0002');

INSERT INTO servicos (nome, descricao, preco, duracao) VALUES
('Corte e finalização', 'Corte personalizado com secagem e finalização.', 85.00, 60),
('Hidratação', 'Tratamento capilar com lavagem e finalização.', 65.00, 45),
('Design de sobrancelhas', 'Modelagem de acordo com os traços do rosto.', 40.00, 30);
