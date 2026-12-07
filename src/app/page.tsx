import Image from "next/image";
import type { ReactNode } from "react";
import { Account } from "@/components/account";
import { AuthProvider } from "@/components/auth-provider";
import { Booking } from "@/components/booking";
import { Header } from "@/components/header";
import { asset, faqs, services, site, steps } from "@/lib/site";

const sameAs = Object.values(site.social).filter(Boolean);

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${site.url}/#website`,
      url: site.url,
      name: site.name,
      description: site.description,
      inLanguage: "pt-BR",
      publisher: { "@id": `${site.url}/#person` },
    },
    {
      "@type": "Person",
      "@id": `${site.url}/#person`,
      name: site.name,
      jobTitle: "Especialista em Posicionamento Estratégico",
      description: site.description,
      url: site.url,
      image: `${site.url}/logomarca.jpg`,
      email: `mailto:${site.email}`,
      knowsAbout: ["Posicionamento estratégico", "Marca pessoal", "Branding", "Estratégia de marca"],
      ...(sameAs.length ? { sameAs } : {}),
    },
    {
      "@type": "ProfessionalService",
      "@id": `${site.url}/#service`,
      name: `${site.name} | ${site.role}`,
      url: site.url,
      image: `${site.url}/logomarca.jpg`,
      logo: `${site.url}/icon`,
      description: site.description,
      email: site.email,
      areaServed: { "@type": "Country", name: "Brasil" },
      availableLanguage: "pt-BR",
      founder: { "@id": `${site.url}/#person` },
      potentialAction: {
        "@type": "ReserveAction",
        target: `${site.url}/#agendar`,
        name: "Agendar reunião",
      },
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Serviços de posicionamento",
        itemListElement: services.map((service) => ({
          "@type": "Offer",
          itemOffered: { "@type": "Service", name: service.title, description: service.description },
        })),
      },
    },
    {
      "@type": "WebPage",
      "@id": `${site.url}/#webpage`,
      url: site.url,
      name: site.title,
      description: site.description,
      inLanguage: "pt-BR",
      isPartOf: { "@id": `${site.url}/#website` },
      about: { "@id": `${site.url}/#person` },
      primaryImageOfPage: `${site.url}/opengraph-image`,
    },
    {
      "@type": "FAQPage",
      "@id": `${site.url}/#faq`,
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.q,
        acceptedAnswer: { "@type": "Answer", text: faq.a },
      })),
    },
  ],
};

const currentYear = new Date().getFullYear();

function SectionLabel({ number, children, light = false }: { number: string; children: ReactNode; light?: boolean }) {
  return (
    <p
      className={`flex items-center gap-4 text-[10px] font-semibold tracking-[0.3em] uppercase ${
        light ? "text-creme/70" : "text-teal"
      }`}
    >
      <span>{number}</span>
      <span className={`h-px w-12 ${light ? "bg-creme/40" : "bg-teal/40"}`} aria-hidden="true" />
      {children}
    </p>
  );
}

const container = "mx-auto w-full max-w-[1500px] px-6 sm:px-10 lg:px-14";

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[70] focus:bg-creme focus:px-5 focus:py-3 focus:text-navy"
      >
        Pular para o conteúdo
      </a>

      <AuthProvider>
        <Header />

        <div className="lg:pl-72">
        <main id="conteudo">
          {/* Abertura assimétrica */}
          <section id="inicio" className="bg-creme text-navy">
            <div className={container}>
              <div className="flex items-center justify-between gap-4 border-b border-navy/15 py-5 text-[10px] font-medium tracking-[0.25em] uppercase">
                <p>Posicionamento estratégico</p>
                <p className="text-right text-navy/55">Online e presencial</p>
              </div>
              <div className="grid items-center gap-14 py-14 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:py-24">
                <div className="lg:col-span-8">
                  <p className="text-xs font-semibold tracking-[0.3em] text-teal uppercase">
                    Estratégia · Marca · Comunicação
                  </p>
                  <h1 className="mt-8 max-w-5xl font-serif text-[clamp(3.4rem,6.7vw,7.2rem)] leading-[0.94] tracking-[-0.035em]">
                    Não é sobre ser visto por todos. É sobre ser <em className="text-teal">escolhido</em> por quem
                    importa.
                  </h1>
                </div>

                <div className="lg:col-span-4">
                  <div className="relative mx-auto flex aspect-[4/5] w-full max-w-sm flex-col items-center justify-center overflow-hidden rounded-t-full bg-teal px-10 text-creme">
                    <span className="absolute top-10 text-[10px] tracking-[0.35em] text-creme/60 uppercase">
                      Marca com intenção
                    </span>
                    <Image
                      src={asset("/marca-dagua.png")}
                      alt="Submarca Vinicius Takeda"
                      width={240}
                      height={240}
                      priority
                      className="h-auto w-[62%] max-w-[240px]"
                    />
                    <p className="absolute inset-x-10 bottom-10 border-t border-creme/30 pt-5 text-center font-serif text-2xl italic">
                      Estratégia que vira percepção.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-8 border-t border-navy/15 py-9 md:grid-cols-[1fr_auto] md:items-center">
                <p className="max-w-2xl text-lg leading-relaxed text-navy/70">
                  Ajudo profissionais e empresas a transformar experiência e conhecimento em uma marca clara, relevante
                  e desejada pelo cliente certo.
                </p>
                <div className="flex flex-wrap items-center gap-6">
                  <a
                    href="#agendar"
                    className="btn-agendar group flex items-center gap-5 px-7 py-4 font-medium"
                  >
                    Agendar reunião
                    <span className="btn-agendar-arrow" aria-hidden="true">
                      →
                    </span>
                  </a>
                  <a href="#sobre" className="border-b border-navy/30 pb-1 text-sm font-medium hover:border-teal hover:text-teal">
                    Conhecer o trabalho
                  </a>
                </div>
              </div>
            </div>
          </section>

          {/* Áreas de atuação */}
          <section aria-label="Áreas de atuação" className="bg-teal text-creme">
            <ul className={`${container} grid sm:grid-cols-3`}>
              {["Posicionamento de marca", "Marca pessoal", "Estratégia de comunicação"].map((item, index) => (
                <li
                  key={item}
                  className="flex items-center gap-4 border-b border-creme/20 py-6 text-sm last:border-b-0 sm:border-b-0 sm:border-l sm:py-8 sm:pl-8 sm:first:border-l-0 sm:first:pl-0"
                >
                  <span className="text-[10px] tracking-widest text-creme/50">0{index + 1}</span>
                  {item}
                </li>
              ))}
            </ul>
          </section>

          {/* Sobre */}
          <section id="sobre" aria-labelledby="sobre-titulo" className="scroll-mt-24 bg-creme text-navy">
            <div className={`${container} py-24 sm:py-32`}>
              <SectionLabel number="01">Sobre mim</SectionLabel>
              <div className="mt-12 grid gap-12 lg:grid-cols-[1.2fr_0.8fr] lg:gap-24">
                <h2 id="sobre-titulo" className="font-serif text-5xl leading-[1.05] tracking-tight sm:text-7xl">
                  Sua trajetória já construiu valor. Meu trabalho é fazer esse valor ser <em className="text-teal">percebido</em>.
                </h2>
                <div className="flex flex-col justify-end">
                  <p className="font-serif text-3xl">Prazer, Vinicius Takeda.</p>
                  <div className="mt-6 space-y-5 leading-relaxed text-navy/70">
                    <p>
                      Trabalho com posicionamento estratégico. Ajudo pessoas e negócios a organizar o que sabem,
                      o que fazem e o que os torna diferentes em uma mensagem clara e consistente.
                    </p>
                    <p>
                      Meu processo começa pela escuta. Antes de falar de imagem ou conteúdo, é preciso entender sua
                      história, seu mercado e o cliente que você quer alcançar.
                    </p>
                    <p>
                      O resultado é uma marca com direção: mais segurança para se comunicar, mais coerência em cada
                      ponto de contato e mais relevância para quem realmente importa.
                    </p>
                  </div>
                </div>
              </div>

              <figure className="reveal mt-20 grid bg-navy text-creme md:grid-cols-[280px_1fr] lg:mt-28">
                <Image
                  src={asset("/logomarca.jpg")}
                  alt="Logomarca Vinicius Takeda, Posicionamento Estratégico"
                  width={700}
                  height={700}
                  sizes="(min-width: 768px) 280px, 100vw"
                  className="h-full max-h-80 w-full object-cover md:max-h-none"
                />
                <blockquote className="flex flex-col justify-between gap-10 p-8 sm:p-12 lg:p-16">
                  <p className="font-serif text-4xl leading-tight sm:text-5xl">
                    “Clareza para ser entendido. Estratégia para ser <em className="text-teal-300">escolhido</em>.”
                  </p>
                  <figcaption className="text-xs tracking-[0.25em] text-creme/50 uppercase">
                    Uma marca consistente começa por dentro
                  </figcaption>
                </blockquote>
              </figure>
            </div>
          </section>

          {/* Serviços em lista editorial */}
          <section id="servicos" aria-labelledby="servicos-titulo" className="scroll-mt-24 bg-navy text-creme">
            <div className={`${container} py-24 sm:py-32`}>
              <SectionLabel number="02" light>
                Serviços
              </SectionLabel>
              <div className="mt-12 grid gap-8 lg:grid-cols-2 lg:items-end">
                <h2 id="servicos-titulo" className="font-serif text-6xl leading-none tracking-tight sm:text-7xl">
                  Duas frentes.
                  <br />
                  <em className="text-teal-300">Um mesmo objetivo.</em>
                </h2>
                <p className="max-w-lg text-lg leading-relaxed text-creme/60 lg:justify-self-end">
                  Cada projeto tem um ponto de partida diferente. O destino é sempre o mesmo: uma marca mais clara,
                  relevante e valorizada.
                </p>
              </div>

              <div className="mt-16 border-b border-white/15 lg:mt-24">
                {services.map((service, index) => (
                  <article
                    key={service.id}
                    className="reveal grid gap-6 border-t border-white/15 py-10 lg:grid-cols-[70px_1fr_1fr] lg:gap-12 lg:py-14"
                  >
                    <span className="text-xs tracking-widest text-teal-300">0{index + 1}</span>
                    <h3 className="max-w-md font-serif text-4xl leading-tight sm:text-5xl">{service.title}</h3>
                    <div>
                      <p className="leading-relaxed text-creme/65">{service.description}</p>
                      <ul className="mt-7 flex flex-wrap gap-2">
                        {service.items.map((item) => (
                          <li key={item} className="border border-white/20 px-3 py-1.5 text-xs text-creme/70">
                            {item}
                          </li>
                        ))}
                      </ul>
                      <a
                        href="#agendar"
                        className="group mt-8 inline-flex items-center gap-3 border-b border-teal-300 pb-2 text-sm font-medium"
                      >
                        Quero conversar sobre isso
                        <span className="transition group-hover:translate-x-1" aria-hidden="true">
                          ↗
                        </span>
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* Método em duas colunas */}
          <section id="metodo" aria-labelledby="metodo-titulo" className="scroll-mt-24 bg-teal text-creme">
            <div className={`${container} grid gap-16 py-24 sm:py-32 lg:grid-cols-[0.85fr_1.15fr] lg:gap-24`}>
              <div>
                <SectionLabel number="03" light>
                  Método
                </SectionLabel>
                <h2 id="metodo-titulo" className="mt-10 font-serif text-6xl leading-[0.98] tracking-tight sm:text-7xl">
                  Simples de entender. <em className="text-navy-950">Feito para aplicar.</em>
                </h2>
                <p className="mt-8 max-w-md text-lg leading-relaxed text-creme/75">
                  Nada de fórmulas prontas ou entregáveis que ficam na gaveta. O processo é construído com você e
                  termina em decisões práticas para o seu dia a dia.
                </p>
                <a
                  href="#agendar"
                  className="group mt-10 inline-flex items-center gap-5 bg-navy-950 px-7 py-4 font-medium transition hover:bg-creme hover:text-navy"
                >
                  Começar pelo diagnóstico
                  <span className="transition group-hover:translate-x-1" aria-hidden="true">
                    →
                  </span>
                </a>
              </div>

              <ol className="border-b border-creme/25">
                {steps.map((step, index) => (
                  <li key={step.title} className="reveal grid grid-cols-[50px_1fr] gap-5 border-t border-creme/25 py-9 sm:grid-cols-[80px_1fr] sm:py-11">
                    <span className="font-serif text-4xl text-creme/40">0{index + 1}</span>
                    <div>
                      <h3 className="font-serif text-4xl">{step.title}</h3>
                      <p className="mt-3 max-w-lg leading-relaxed text-creme/75">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* Agendamento em etapas */}
          <section id="agendar" aria-labelledby="agendar-titulo" className="scroll-mt-24 bg-creme text-navy">
            <div className={`${container} py-24 sm:py-32`}>
              <SectionLabel number="04">Agenda</SectionLabel>
              <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px] lg:items-end">
                <h2 id="agendar-titulo" className="max-w-4xl font-serif text-6xl leading-[0.98] tracking-tight sm:text-7xl">
                  Vamos conversar sobre o seu <em className="text-teal">próximo passo</em>?
                </h2>
                <p className="leading-relaxed text-navy/65">
                  Escolha o assunto, o melhor dia e conte um pouco sobre você. A reunião tem cerca de 60 minutos.
                </p>
              </div>

              <div className="mt-14 lg:mt-20">
                <Booking />
              </div>
              <p className="mt-6 text-xs leading-relaxed text-navy/50">
                O horário é confirmado na hora e fica bloqueado para outras pessoas. Para consultar ou cancelar, use
                a seção Minhas reuniões com o mesmo e-mail.
              </p>
            </div>
          </section>

          {/* Perguntas frequentes */}
          <section id="faq" aria-labelledby="faq-titulo" className="scroll-mt-24 bg-navy-950 text-creme">
            <div className={`${container} grid gap-14 py-24 sm:py-32 lg:grid-cols-[0.7fr_1.3fr] lg:gap-24`}>
              <div>
                <SectionLabel number="06" light>
                  Dúvidas frequentes
                </SectionLabel>
                <h2 id="faq-titulo" className="mt-10 font-serif text-5xl leading-tight sm:text-6xl">
                  Antes da nossa <em className="text-teal-300">conversa</em>.
                </h2>
                <p className="mt-6 max-w-sm leading-relaxed text-creme/55">
                  Não encontrou o que procurava? Envie sua pergunta junto com a solicitação de reunião.
                </p>
              </div>

              <div className="grid gap-x-8 sm:grid-cols-2">
                {faqs.map((faq, index) => (
                  <details
                    key={faq.q}
                    className={`group border-t border-white/15 py-7 ${index === faqs.length - 1 ? "sm:col-span-2" : ""}`}
                    open={index === 0}
                  >
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-4">
                      <h3 className="font-serif text-2xl leading-snug">{faq.q}</h3>
                      <span
                        className="mt-1 text-xl text-teal-300 transition group-open:rotate-45"
                        aria-hidden="true"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-4 text-sm leading-relaxed text-creme/60">{faq.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>

          <Account />
        </main>

        <footer className="bg-navy-950 text-creme">
          <div className={container}>
            <a href="#agendar" className="group flex items-center justify-between gap-6 border-y border-white/15 py-10 sm:py-14">
              <span>
                <span className="block text-[10px] tracking-[0.3em] text-teal-300 uppercase">Próximo passo</span>
                <span className="mt-3 block font-serif text-5xl sm:text-7xl">Vamos conversar?</span>
              </span>
              <span className="text-5xl transition group-hover:translate-x-2 group-hover:-translate-y-2 sm:text-7xl" aria-hidden="true">
                ↗
              </span>
            </a>

            <div className="grid gap-10 py-12 md:grid-cols-3">
              <div className="flex items-center gap-4">
                <Image src={asset("/marca-dagua.png")} alt="" width={2457} height={2456} className="h-12 w-12 object-contain" />
                <div>
                  <p className="font-serif text-2xl">{site.name}</p>
                  <p className="mt-1 text-[9px] tracking-[0.3em] text-creme/45 uppercase">{site.role}</p>
                </div>
              </div>
              <address className="text-sm text-creme/55 not-italic md:text-center">
                <a href={`mailto:${site.email}`} className="transition hover:text-creme">
                  {site.email}
                </a>
                <p className="mt-2">Reuniões online e presenciais</p>
              </address>
              <p className="text-xs text-creme/40 md:self-end md:text-right">
                © {currentYear} {site.name}
                <br />
                Todos os direitos reservados.
              </p>
            </div>

            <div className="flex flex-col items-start gap-3 border-t border-white/15 py-8 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[10px] tracking-[0.3em] text-creme/45 uppercase">Desenvolvido por</p>
              <a
                href="https://riadcode.com.br/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="RiadCode, abrir site em nova aba"
                className="transition hover:opacity-80"
              >
                <Image
                  src={asset("/riadcode-logo.webp")}
                  alt="RiadCode"
                  width={720}
                  height={200}
                  className="h-12 w-auto"
                />
              </a>
            </div>
          </div>
        </footer>
      </div>
      </AuthProvider>
    </>
  );
}
