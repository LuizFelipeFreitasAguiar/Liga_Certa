import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { isAuthenticated } from '@/utils/auth';
import { useMutation } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { FigmaAuthShell } from '@/components/layout/FigmaAuthShell';
import { FigmaErrorBanner, FigmaSuccessBanner } from '@/components/layout/FigmaAppUI';
import { getApiErrorMessage } from '@/utils/apiError';
import api from '@/api/client';

const schema = z.object({
  name: z.string().min(2, 'Nome obrigatório'),
  email: z.string().email('E-mail inválido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
  confirmPassword: z.string(),
  role: z.enum(['ORGANIZER', 'TEAM']),
}).refine((d) => d.password === d.confirmPassword, {
  message: 'Senhas não conferem',
  path: ['confirmPassword'],
});

type FormData = z.infer<typeof schema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (isAuthenticated()) navigate('/dashboard', { replace: true });
  }, [navigate]);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'ORGANIZER' },
  });

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      api.post('/auth/register', {
        name: data.name,
        email: data.email,
        password: data.password,
        role: data.role,
      }),
    onSuccess: () => {
      setErrorMsg('');
      setSuccessMsg('Conta criada com sucesso! Redirecionando para o login…');
      setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: { success: 'Conta criada com sucesso. Faça login para continuar.' },
        });
      }, 900);
    },
    onError: (err) => {
      setSuccessMsg('');
      setErrorMsg(getApiErrorMessage(err, 'Falha ao cadastrar. Verifique os dados e tente novamente.'));
    },
  });

  return (
    <FigmaAuthShell
      activeTab="register"
      title="Crie sua conta e faça parte da Liga Certa"
      subtitle="Preencha os dados abaixo para criar sua conta e começar agora mesmo."
    >
      {successMsg && <FigmaSuccessBanner message={successMsg} />}
      {errorMsg && <FigmaErrorBanner message={errorMsg} />}
      <form
        onSubmit={handleSubmit((d) => {
          setErrorMsg('');
          mutation.mutate(d);
        })}
        className="space-y-5"
      >
        <div>
          <label className="font-display text-xl font-semibold text-white sm:text-2xl">Nome completo</label>
          <input placeholder="Digite seu nome completo" className="liga-input-dark mt-3" {...register('name')} />
          {errors.name && <p className="mt-2 text-sm text-red-400">{errors.name.message}</p>}
        </div>
        <div>
          <label className="font-display text-xl font-semibold text-white sm:text-2xl">E-mail</label>
          <input type="email" placeholder="Digite seu melhor e-mail" className="liga-input-dark mt-3" autoComplete="email" {...register('email')} />
          {errors.email && <p className="mt-2 text-sm text-red-400">{errors.email.message}</p>}
        </div>
        <div>
          <label className="font-display text-xl font-semibold text-white sm:text-2xl">Tipo de conta</label>
          <select className="liga-input-dark mt-3 appearance-none" {...register('role')}>
            <option value="ORGANIZER">Organização — cria e gerencia torneios</option>
            <option value="TEAM">Time — entra no torneio com código</option>
          </select>
          {errors.role && <p className="mt-2 text-sm text-red-400">{errors.role.message}</p>}
        </div>
        <div>
          <label className="font-display text-xl font-semibold text-white sm:text-2xl">Senha</label>
          <input type="password" placeholder="Crie uma senha forte" className="liga-input-dark mt-3" autoComplete="new-password" {...register('password')} />
          {errors.password && <p className="mt-2 text-sm text-red-400">{errors.password.message}</p>}
        </div>
        <div>
          <label className="font-display text-xl font-semibold text-white sm:text-2xl">Confirma a senha</label>
          <input type="password" placeholder="Confirme sua senha" className="liga-input-dark mt-3" autoComplete="new-password" {...register('confirmPassword')} />
          {errors.confirmPassword && <p className="mt-2 text-sm text-red-400">{errors.confirmPassword.message}</p>}
        </div>
        <button type="submit" disabled={mutation.isPending || Boolean(successMsg)} className="liga-btn-primary w-full disabled:opacity-60">
          {mutation.isPending ? <Loader2 className="mx-auto h-6 w-6 animate-spin" /> : 'Criar a minha conta'}
        </button>
        <p className="text-center font-display text-base text-white/80 sm:text-xl">
          Já tem uma conta? <Link to="/login" className="text-liga-blue hover:underline">Entrar</Link>
        </p>
      </form>
    </FigmaAuthShell>
  );
}
