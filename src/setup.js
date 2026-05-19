const pool = require('./database')

async function criarTabelas() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS clinicas (
      id SERIAL PRIMARY KEY,
      nome VARCHAR(100) NOT NULL,
      horario VARCHAR(100) NOT NULL,
      servicos TEXT NOT NULL,
      telefone VARCHAR(20),
      criado_em TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS agendamentos (
      id SERIAL PRIMARY KEY,
      clinica_id INTEGER REFERENCES clinicas(id),
      paciente_nome VARCHAR(100) NOT NULL,
      paciente_telefone VARCHAR(20) NOT NULL,
      servico VARCHAR(100) NOT NULL,
      data_hora TIMESTAMP NOT NULL,
      criado_em TIMESTAMP DEFAULT NOW()
    );
  `)

  console.log('Tabelas criadas com sucesso!')
  process.exit()
}

criarTabelas()