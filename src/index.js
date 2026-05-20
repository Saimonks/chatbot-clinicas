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

app.post('/webhook/:clinicaId', async (req, res) => {
  console.log('Webhook recebido:', JSON.stringify(req.body, null, 2))

  const { data, event } = req.body

  if (event !== 'messages.upsert') {
    console.log('Evento ignorado:', event)
    return res.sendStatus(200)
  }

  if (data.key.fromMe) {
    console.log('Mensagem própria, ignorando')
    return res.sendStatus(200)
  }

  const clinicaId = req.params.clinicaId
  const telefone = req.body.sender?.replace('@s.whatsapp.net', '') || data.key.remoteJid.replace('@s.whatsapp.net', '')
  const mensagem = data.message?.conversation || data.message?.extendedTextMessage?.text

  console.log('Telefone:', telefone)
  console.log('Mensagem:', mensagem)

  if (!mensagem) {
    console.log('Mensagem vazia, ignorando')
    return res.sendStatus(200)
  }

  const clinica = await buscarClinica(clinicaId)
  if (!clinica) {
    console.log('Clínica não encontrada:', clinicaId)
    return res.sendStatus(200)
  }

  const sessionId = `${clinicaId}_${telefone}`
  if (!conversas[sessionId]) conversas[sessionId] = []

  const respostaRaw = await chat(mensagem, clinica, conversas[sessionId])
  console.log('Resposta da IA:', respostaRaw)

  conversas[sessionId].push({ role: 'user', text: mensagem })
  conversas[sessionId].push({ role: 'model', text: respostaRaw })

  let resposta = respostaRaw

  try {
    const json = JSON.parse(respostaRaw)
    if (json.agendar) {
      const [dia, mes, resto] = json.dataHora.split('/')
      const [ano, hora] = resto.split(' ')
      const dataHora = new Date(`${ano}-${mes}-${dia}T${hora}:00`)
      const disponivel = await verificarDisponibilidade(clinicaId, dataHora)

      if (!disponivel) {
        resposta = 'Esse horário já está ocupado. Pode escolher outro horário?'
      } else {
        await criarAgendamento(clinicaId, json.nome, json.telefone, json.servico, dataHora)
        conversas[sessionId] = []
        resposta = `Agendamento confirmado! ${json.nome}, seu ${json.servico} está marcado para ${json.dataHora}. Até lá!`
      }
    }
  } catch (e) {}

  console.log('Enviando resposta:', resposta)

  const fetchResult = await fetch(`http://localhost:8080/message/sendText/operon`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': 'chatbot123'
    },
    body: JSON.stringify({
      number: '5579998164602',
      text: resposta
    })
  })

  const fetchJson = await fetchResult.json()
  console.log('Resultado do envio:', JSON.stringify(fetchJson, null, 2))

  res.sendStatus(200)
})

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`)
})