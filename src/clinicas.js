const pool = require('./database')

async function criarClinica(nome, horario, servicos, telefone) {
  const result = await pool.query(
    'INSERT INTO clinicas (nome, horario, servicos, telefone) VALUES ($1, $2, $3, $4) RETURNING *',
    [nome, horario, servicos, telefone]
  )
  return result.rows[0]
}

async function buscarClinica(id) {
  const result = await pool.query('SELECT * FROM clinicas WHERE id = $1', [id])
  return result.rows[0]
}

module.exports = { criarClinica, buscarClinica }