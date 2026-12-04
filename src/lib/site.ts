// Dados centrais do site. Troque os contatos e a URL pelos reais antes de publicar.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const asset = (path: string) => `${basePath}${path}`;

export const site = {
  name: "Vinicius Takeda",
  role: "Posicionamento Estratégico",
  basePath,
  title: "Vinicius Takeda | Consultoria de Posicionamento Estratégico e Marca Pessoal",
  description:
    "Vinicius Takeda ajuda profissionais e empresas a construir autoridade com posicionamento estratégico e marca pessoal. Agende sua reunião online ou presencial.",
  // Defina NEXT_PUBLIC_SITE_URL no ambiente de produção (ex.: https://www.seudominio.com.br)
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.viniciustakeda.com.br").replace(/\/$/, ""),
  locale: "pt_BR",
  email: "contato@viniciustakeda.com.br",
  whatsapp: "5500000000000", // DDI + DDD + número, só dígitos
  social: {
    instagram: "", // ex.: https://www.instagram.com/usuario
    linkedin: "", // ex.: https://www.linkedin.com/in/usuario
  },
  keywords: [
    "Vinicius Takeda",
    "posicionamento estratégico",
    "consultoria de posicionamento",
    "marca pessoal",
    "branding pessoal",
    "estratégia de marca",
    "autoridade digital",
    "mentoria de posicionamento",
    "consultor de marca",
  ],
} as const;

export const booking = {
  horarios: ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00", "18:00"],
  diasAtendimento: [1, 2, 3, 4, 5], // 0 = domingo ... 6 = sábado
  mesesAFrente: 3,
  duracaoMinutos: 60,
} as const;

export const services = [
  {
    id: "diagnostico",
    title: "Diagnóstico de posicionamento",
    description:
      "Uma leitura honesta de como sua marca é percebida hoje, onde ela perde força e quais oportunidades estão abertas no seu mercado.",
    items: ["Análise de presença atual", "Mapa de concorrência", "Pontos de melhoria priorizados"],
  },
  {
    id: "consultoria",
    title: "Consultoria estratégica",
    description:
      "Definimos público, proposta de valor, diferenciais e mensagem central para que você comunique com clareza e seja escolhido.",
    items: ["Proposta de valor", "Narrativa da marca", "Plano de comunicação"],
  },
  {
    id: "mentoria",
    title: "Mentoria de marca pessoal",
    description:
      "Acompanhamento próximo para transformar o seu conhecimento em autoridade e construir uma presença profissional consistente.",
    items: ["Encontros recorrentes", "Revisão de conteúdo", "Evolução acompanhada"],
  },
] as const;

export const steps = [
  { title: "Escuta", text: "Entendo sua história, objetivos e o momento do seu negócio." },
  { title: "Diagnóstico", text: "Analiso mercado, público e a percepção atual da sua marca." },
  { title: "Estratégia", text: "Construímos juntos o posicionamento e a mensagem central." },
  { title: "Execução", text: "Você sai com um plano prático para aplicar no dia a dia." },
] as const;

export const faqs = [
  {
    q: "O que é posicionamento estratégico?",
    a: "É a definição clara de como você ou sua empresa quer ser percebido pelo público certo. Envolve proposta de valor, diferenciais e uma mensagem consistente em todos os pontos de contato.",
  },
  {
    q: "Para quem é a consultoria?",
    a: "Para profissionais liberais, especialistas, empreendedores e empresas que querem ser reconhecidos pelo que fazem de melhor e parar de competir apenas por preço.",
  },
  {
    q: "Como funciona a primeira reunião?",
    a: "É uma conversa de cerca de 60 minutos para entender seu momento e seus objetivos. A partir dela, indico o formato de trabalho mais adequado para você.",
  },
  {
    q: "As reuniões são online ou presenciais?",
    a: "Os dois formatos estão disponíveis. Basta escolher a opção desejada no formulário de agendamento.",
  },
  {
    q: "Como confirmo meu horário?",
    a: "Depois de escolher dia e horário e preencher seus dados, você envia a solicitação pelo WhatsApp ou e-mail com um clique e recebe a confirmação.",
  },
] as const;
