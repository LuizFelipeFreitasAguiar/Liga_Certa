import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { FigmaAuthShell } from '@/components/layout/FigmaAuthShell';
import { FigmaErrorBanner, FigmaSuccessBanner } from '@/components/layout/FigmaAppUI';
import { getApiErrorMessage } from '@/utils/apiError';
import { CONTACT_EMAIL, CONTACT_WHATSAPP_DISPLAY, CONTACT_WHATSAPP_URL } from '@/utils/contact';
import api from '@/api/client';

const schema = z.object({ email: z.string().email('E-mail inválido') });
type FormData = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const [errorMsg, setErrorMsg] = useState('');
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const mutation = useMutation({
    mutationFn: (data: FormData) => api.post('/auth/forgot-password', data),
    onError: (err) => setErrorMsg(getApiErrorMessage(err, 'Não foi possível enviar a solicitação.')),
  });

  return (
    <FigmaAuthShell
      activeTab="login"
      title="Recuperar senha"
      subtitle="Informe seu e-mail. Se precisar, o admin também pode gerar uma senha temporária."
    >
      {errorMsg && <FigmaErrorBanner message={errorMsg} />}
      {mutation.isSuccess ? (
        <FigmaSuccessBanner message="Se o e-mail existir, você receberá as instruções em breve. Também pode pedir ao admin para resetar a senha." />
      ) : (
        <form
          onSubmit={handleSubmit((d) => {
            setErrorMsg('');
            mutation.mutate(d);
          })}
          className="space-y-6"
        >
          <div>
            <label className="font-display text-xl font-semibold text-white sm:text-2xl">E-mail</label>
            <input type="email" placeholder="Digite seu e-mail" className="liga-input-dark mt-3" {...register('email')} />
            {errors.email && <p className="mt-2 text-sm text-red-400">{errors.email.message}</p>}
          </div>
          <button type="submit" disabled={mutation.isPending} className="liga-btn-primary w-full disabled:opacity-60">
            {mutation.isPending ? <Loader2 className="mx-auto h-6 w-6 animate-spin" /> : 'Enviar solicitação'}
          </button>
        </form>
      )}
      <p className="mt-6 text-center font-display text-sm text-white/70">
        Precisa de ajuda?{' '}
        <a href={CONTACT_WHATSAPP_URL} className="text-liga-blue hover:underline" target="_blank" rel="noreferrer">
          WhatsApp {CONTACT_WHATSAPP_DISPLAY}
        </a>
        {' · '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-liga-blue hover:underline">{CONTACT_EMAIL}</a>
      </p>
      <p className="mt-4 text-center font-display text-base text-white/80">
        <Link to="/login" className="text-liga-blue hover:underline">← Voltar ao login</Link>
      </p>
    </FigmaAuthShell>
  );
}
