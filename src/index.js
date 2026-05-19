const express = require('express')
const dotenv = require('dotenv')
const { chat } = require('./gemini')
const { criarClinica, buscarClinica } = require('./clinicas')
const { criarAgendamento, listarAgendamentos, verificarDisponibilidade } = require('./agendamentos')

dotenv.config()

const app = express()
app.use(express.json())

const PORT = process.env.PORT || 3000
const conversas = {}

app.get('/', (req, res) => {
  res.json({ status: 'Chatbot rodando!' })
})

app.post('/clinicas', async (req, res) => {
  const { nome, horario, servicos, telefone } = req.body
  const clinica = await criarClinica(nome, horario, servicos, telefone)
  res.json(clinica)
})

app.get('/clinicas/:id/agendamentos', async (req, res) => {
  const agendamentos = await listarAgendamentos(req.params.id)
  res.json(agendamentos)
})

app.post('/chat/:clinicaId', async (req, res) => {
  const { mensagem, sessionId } = req.body
  const clinicaId = req.params.clinicaId
  const clinica = await buscarClinica(clinicaId)

  if (!clinica) {
    return res.status(404).json({ erro: 'Clínica não encontrada' })
  }

  if (!conversas[sessionId]) conversas[sessionId] = []

  const respostaRaw = await chat(mensagem, clinica, conversas[sessionId])

  conversas[sessionId].push({ role: 'user', text: mensagem })
  conversas[sessionId].push({ role: 'model', text: respostaRaw })

  try {
    const json = JSON.parse(respostaRaw)
    if (json.agendar) {
      const [dia, mes, resto] = json.dataHora.split('/')
      const [ano, hora] = resto.split(' ')
      const dataHora = new Date(`${ano}-${mes}-${dia}T${hora}:00`)

      const disponivel = await verificarDisponibilidade(clinicaId, dataHora)

      if (!disponivel) {
        return res.json({ resposta: 'Esse horário já está ocupado. Pode escolher outro horário?' })
      }

      await criarAgendamento(clinicaId, json.nome, json.telefone, json.servico, dataHora)
      conversas[sessionId] = []
      return res.json({ resposta: `Agendamento confirmado! ${json.nome}, seu ${json.servico} está marcado para ${json.dataHora}. Até lá!` })
    }
  } catch (e) {}

  res.json({ resposta: respostaRaw })
})

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`)
})