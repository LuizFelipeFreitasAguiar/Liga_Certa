import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

export function HomePricingSection() {
  return (
    <section id="planos" className="relative overflow-hidden bg-liga-navy py-20 text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(ellipse at 20% 20%, rgba(37,99,235,0.35), transparent 50%), radial-gradient(ellipse at 80% 80%, rgba(14,165,233,0.2), transparent 45%)',
        }}
      />
      <div className="relative mx-auto max-w-5xl px-6 lg:px-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="text-center"
        >
          <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-liga-blue">Plano</p>
          <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Simples e previsível</h2>
          <p className="mx-auto mt-3 max-w-2xl font-display text-white/70">
            Cobrança por participante, com validade definida. Ideal para ligas e federações que precisam organizar tudo em um só lugar.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mx-auto mt-10 max-w-xl rounded-3xl border border-white/15 bg-white/5 p-8 backdrop-blur"
        >
          <p className="font-display text-sm text-white/60">Por participante</p>
          <p className="mt-2 font-display text-5xl font-bold tracking-tight">
            R$ 25<span className="text-2xl font-semibold text-white/70">,00</span>
          </p>
          <ul className="mt-6 space-y-3 font-display text-white/80">
            <li className="flex justify-between border-b border-white/10 pb-3">
              <span>360 participantes</span>
              <span className="font-semibold text-white">R$ 9.000,00</span>
            </li>
            <li className="flex justify-between border-b border-white/10 pb-3">
              <span>Validade</span>
              <span className="font-semibold text-white">60 dias</span>
            </li>
            <li className="flex justify-between">
              <span>Campeonatos isolados</span>
              <span className="font-semibold text-liga-blue">Incluído</span>
            </li>
          </ul>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link to="/register" className="liga-btn-primary inline-flex justify-center text-sm">
              Criar conta
            </Link>
            <Link
              to="/login"
              className="inline-flex justify-center rounded-xl border border-white/25 px-5 py-3 font-display text-sm font-semibold text-white hover:bg-white/10"
            >
              Já tenho conta
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
