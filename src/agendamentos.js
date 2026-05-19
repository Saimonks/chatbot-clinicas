const pool = require('./database')

function formatarData(data) {
  const d = new Date(data)
  d.setHours(d.getHours() - 3)
  return d.toISOString().replace('T', ' ').substring(0, 16)
}

async function criarAgendamento(clinicaId, pacienteNome, pacienteTelefone, servico, dataHora) {
  const result = await pool.query(
    `INSERT INTO agendamentos 
     (clinica_id, paciente_nome, paciente_telefone, servico, data_hora) 
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [clinicaId, pacienteNome, pacienteTelefone, servico, dataHora]
  )
  return result.rows[0]
}

async function listarAgendamentos(clinicaId) {
  const result = await pool.query(
    `SELECT * FROM agendamentos 
     WHERE clinica_id = $1 
     ORDER BY data_hora ASC`,
    [clinicaId]
  )
  return result.rows.map(row => ({
    ...row,
    data_hora: formatarData(row.data_hora),
    criado_em: formatarData(row.criado_em)
  }))
}

async function verificarDisponibilidade(clinicaId, dataHora) {
  const result = await pool.query(
    `SELECT * FROM agendamentos 
     WHERE clinica_id = $1 AND data_hora = $2`,
    [clinicaId, dataHora]
  )
  return result.rows.length === 0
}

module.exports = { criarAgendamento, listarAgendamentos, verificarDisponibilidade }