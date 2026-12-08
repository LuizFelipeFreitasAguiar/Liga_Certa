import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { isAuthenticated, mustChangePassword, setAuthUser } from '@/utils/auth';
import { useMutation } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { FigmaAuthShell } from '@/components/layout/FigmaAuthShell';
import { FigmaErrorBanner, FigmaSuccessBanner } from '@/components/layout/FigmaAppUI';
import { getApiErrorMessage } from '@/utils/apiError';
import api from '@/api/client';

const schema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(1, 'Informe a senha'),
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const flashSuccess = (location.state as { success?: string } | null)?.success;
  const [successMsg, setSuccessMsg] = useState(flashSuccess || '');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isAuthenticated()) return;
    navigate(mustChangePassword() ? '/change-password' : '/dashboard', { replace: true });
  }, [navigate]);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const mutation = useMutation({
    mutationFn: (data: FormData) => api.post('/auth/login', data),
    onSuccess: (res) => {
      setErrorMsg('');
      localStorage.setItem('liga_certa_token', res.data.accessToken);
      const mustChange = Boolean(res.data.mustChangePassword || res.data.user?.mustChangePassword);
      if (res.data.user) setAuthUser({ ...res.data.user, mustChangePassword: mustChange });
      navigate(mustChange ? '/change-password' : '/dashboard', {
        replace: true,
        state: mustChange ? undefined : { success: 'Login realizado com sucesso.' },
      });
    },
    onError: (err) => {
      setSuccessMsg('');
      setErrorMsg(getApiErrorMessage(err, 'E-mail ou senha incorretos.'));
    },
  });

  return (
    <FigmaAuthShell
      activeTab="login"
      title="Bem-vindo de volta!"
      subtitle="Entre com seu e-mail e senha para acessar seus campeonatos."
    >
      {successMsg && <FigmaSuccessBanner message={successMsg} />}
      {errorMsg && <FigmaErrorBanner message={errorMsg} />}
      <form
        onSubmit={handleSubmit((d) => {
          setErrorMsg('');
          mutation.mutate(d);
        })}
        className="space-y-6"
      >
        <div>
          <label className="font-display text-xl font-semibold text-white sm:text-2xl">E-mail</label>
          <input
            type="email"
            placeholder="Digite seu e-mail"
            className="liga-input-dark mt-3"
            autoComplete="email"
            {...register('email')}
          />
          {errors.email && <p className="mt-2 text-sm text-red-400">{errors.email.message}</p>}
        </div>
        <div>
          <label className="font-display text-xl font-semibold text-white sm:text-2xl">Senha</label>
          <input
            type="password"
            placeholder="Digite sua senha"
            className="liga-input-dark mt-3"
            autoComplete="current-password"
            {...register('password')}
          />
          {errors.password && <p className="mt-2 text-sm text-red-400">{errors.password.message}</p>}
        </div>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="font-display text-base text-liga-blue hover:underline sm:text-xl">
            Esqueci minha senha
          </Link>
        </div>
        <button type="submit" disabled={mutation.isPending} className="liga-btn-primary w-full disabled:opacity-60">
          {mutation.isPending ? <Loader2 className="mx-auto h-6 w-6 animate-spin" /> : 'Entrar na minha conta'}
        </button>
        <p className="text-center font-display text-base text-white/80 sm:text-xl">
          Não tem conta?{' '}
          <Link to="/register" className="text-liga-blue hover:underline">Criar conta</Link>
        </p>
      </form>
    </FigmaAuthShell>
  );
}
