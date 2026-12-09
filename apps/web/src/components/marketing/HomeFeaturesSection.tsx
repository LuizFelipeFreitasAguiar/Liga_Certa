const steps = [
  {
    title: 'Abra a competição',
    text: 'Defina categorias, idades, limite de equipes e o regulamento. O link de inscrição fica pronto para os responsáveis.',
  },
  {
    title: 'Receba equipes e atletas',
    text: 'Cada equipe entra com documentos e responsável. Quem ainda não tem atleta aparece com aviso, sem sumir da lista.',
  },
  {
    title: 'Jogue e registre presença',
    text: 'Crie a partida pelo grupo, lance a súmula e confirme a presença pelo QR do comprovante.',
  },
  {
    title: 'Exporte a prestação',
    text: 'Relação nominal, autorizações e consolidado ficam na central de relatórios, em CSV ou PDF.',
  },
];

export function HomeFeaturesSection() {
  return (
    <section id="caracteristicas" className="bg-[#07111f] px-6 py-16 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-semibold text-white">Como a organização usa</h2>
        <p className="mt-2 max-w-2xl font-display text-base text-white/65">
          Quatro etapas, do cadastro até o relatório. Sem planilha paralela.
        </p>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2">
          {steps.map((step, index) => (
            <li key={step.title} className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <p className="font-display text-xs font-semibold uppercase tracking-wide text-liga-blue">
                Etapa {index + 1}
              </p>
              <h3 className="mt-2 font-display text-lg font-semibold text-white">{step.title}</h3>
              <p className="mt-2 font-display text-sm leading-relaxed text-white/65">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
