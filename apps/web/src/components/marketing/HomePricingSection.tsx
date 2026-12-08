import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, MessageCircle } from 'lucide-react';
import {
  CONTACT_EMAIL,
  CONTACT_MAILTO,
  CONTACT_WHATSAPP_DISPLAY,
  PLAN_OPTIONS,
  PRICE_PER_PARTICIPANT,
  planWhatsAppMessage,
} from '@/utils/contact';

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
      <div className="relative mx-auto max-w-7xl px-6 lg:px-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="text-center"
        >
          <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-liga-blue">Planos</p>
          <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Escolha o pacote da sua liga</h2>
          <p className="mx-auto mt-3 max-w-2xl font-display text-white/70">
            Todos os planos pagos usam R$ {PRICE_PER_PARTICIPANT},00 por participante e validade de 60 dias.
            Conta de time é livre. Para assinar, fale no WhatsApp ou e-mail — o admin libera a cota no e-mail da organização.
          </p>
        </motion.div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {PLAN_OPTIONS.map((plan, i) => (
            <motion.article
              key={plan.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.06 }}
              className={
                plan.featured
                  ? 'flex flex-col rounded-3xl border border-liga-blue/50 bg-liga-blue/15 p-6 backdrop-blur'
                  : 'flex flex-col rounded-3xl border border-white/15 bg-white/5 p-6 backdrop-blur'
              }
            >
              {plan.featured && (
                <p className="mb-3 font-display text-xs font-semibold uppercase tracking-wider text-liga-blue">
                  Mais escolhido
                </p>
              )}
              <p className="font-display text-sm text-white/60">{plan.name}</p>
              <p className="mt-2 font-display text-3xl font-bold tracking-tight">
                {plan.priceLabel}
                {plan.priceHint && (
                  <span className="text-base font-semibold text-white/60">{plan.priceHint}</span>
                )}
              </p>
              <p className="mt-2 font-display text-sm text-white/65">{plan.blurb}</p>

              <ul className="mt-6 flex-1 space-y-3 font-display text-sm text-white/80">
                {plan.participants != null && (
                  <li className="flex justify-between gap-3 border-b border-white/10 pb-2">
                    <span>{plan.participants} participantes</span>
                    <span className="font-semibold text-white">{plan.totalLabel}</span>
                  </li>
                )}
                <li className="flex justify-between gap-3 border-b border-white/10 pb-2">
                  <span>Times</span>
                  <span className="font-semibold text-white">{plan.teams}</span>
                </li>
                <li className="flex justify-between gap-3 border-b border-white/10 pb-2">
                  <span>Validade</span>
                  <span className="font-semibold text-white">{plan.validity}</span>
                </li>
                <li className="flex justify-between gap-3">
                  <span>Liberação</span>
                  <span className="font-semibold text-liga-blue">
                    {plan.free ? 'automática' : 'pelo admin'}
                  </span>
                </li>
              </ul>

              {plan.cta === 'register' ? (
                <Link to="/register" className="liga-btn-primary mt-8 inline-flex w-full justify-center text-sm">
                  Criar conta grátis
                </Link>
              ) : (
                <div className="mt-8 space-y-2">
                  <a
                    href={planWhatsAppMessage('', plan.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="liga-btn-primary inline-flex w-full items-center justify-center gap-2 text-sm"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Quero o {plan.name}
                  </a>
                  <a
                    href={CONTACT_MAILTO}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 font-display text-sm text-white/80 hover:bg-white/10"
                  >
                    <Mail className="h-4 w-4" />
                    E-mail
                  </a>
                </div>
              )}
            </motion.article>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="mt-10 rounded-2xl border border-white/10 bg-black/20 px-6 py-5 text-center"
        >
          <p className="font-display text-white/75">
            Precisa de outra quantidade? Montamos sob medida.
          </p>
          <div className="mt-4 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href={planWhatsAppMessage('Quero um plano personalizado.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 font-display text-sm font-semibold text-liga-blue hover:underline"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp {CONTACT_WHATSAPP_DISPLAY}
            </a>
            <span className="hidden text-white/30 sm:inline">·</span>
            <a href={CONTACT_MAILTO} className="font-display text-sm font-semibold text-white/80 hover:underline">
              {CONTACT_EMAIL}
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
