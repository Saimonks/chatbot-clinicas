const { GoogleGenerativeAI } = require('@google/generative-ai')
const dotenv = require('dotenv')
dotenv.config()

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)

async function chat(mensagem, contextoClinica, historicoConversa = []) {
  const model = genAI.getGenerativeModel({ model: 'gemini-flash-latest' })

  const systemPrompt = `
    Você é um atendente virtual da clínica: ${contextoClinica.nome}.
    Horário de funcionamento: ${contextoClinica.horario}.
    Serviços oferecidos: ${contextoClinica.servicos}.
    Telefone: ${contextoClinica.telefone}.

    Você pode ajudar o paciente a agendar consultas.
    Quando o paciente quiser agendar, colete essas informações uma por vez:
    1. Nome completo
    2. Telefone
    3. Serviço desejado
    4. Data e horário desejado (formato: DD/MM/AAAA HH:MM)

    Quando tiver todos os dados, responda EXATAMENTE neste formato JSON e nada mais:
    {"agendar": true, "nome": "...", "telefone": "...", "servico": "...", "dataHora": "DD/MM/AAAA HH:MM"}

    Se não estiver agendando, responda em texto simples, sem markdown, sem asteriscos.
  `

  const historico = historicoConversa.map(h => ({
    role: h.role,
    parts: [{ text: h.text }]
  }))

  const chatSession = model.startChat({
    history: [
      { role: 'user', parts: [{ text: systemPrompt }] },
      { role: 'model', parts: [{ text: 'Entendido! Estou pronto para atender.' }] },
      ...historico
    ]
  })

  const result = await chatSession.sendMessage(mensagem)
  return result.response.text()
}

module.exports = { chat }