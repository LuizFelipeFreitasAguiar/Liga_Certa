import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { FigmaAuthShell } from '@/components/layout/FigmaAuthShell';
import { FigmaErrorBanner, FigmaSuccessBanner } from '@/components/layout/FigmaAppUI';
import { getAuthUser, setAuthUser, isAuthenticated } from '@/utils/auth';
import { getApiErrorMessage } from '@/utils/apiError';
import { useEffect, useState } from 'react';
import api from '@/api/client';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Informe a senha atual ou temporária'),
    newPassword: z.string().min(6, 'Mínimo 6 caracteres'),
    confirmPassword: z.string().min(6, 'Confirme a senha'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Senhas não conferem',
    path: ['confirmPassword'],
  });

type FormData = z.infer<typeof schema>;

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const user = getAuthUser();
  const mustChange = Boolean(user?.mustChangePassword);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isAuthenticated()) navigate('/login', { replace: true });
  }, [navigate]);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      api.post('/auth/change-password', {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      }),
    onSuccess: () => {
      setErrorMsg('');
      setSuccessMsg('Senha atualizada com sucesso! Abrindo o painel…');
      if (user) setAuthUser({ ...user, mustChangePassword: false });
      setTimeout(() => navigate('/dashboard', { replace: true, state: { success: 'Senha alterada com sucesso.' } }), 700);
    },
    onError: (err) => {
      setSuccessMsg('');
      setErrorMsg(getApiErrorMessage(err, 'Não foi possível alterar a senha.'));
    },
  });

  return (
    <FigmaAuthShell
      activeTab="login"
      title={mustChange ? 'Troque a senha temporária' : 'Alterar senha'}
      subtitle={
        mustChange
          ? 'No primeiro acesso após a liberação, defina uma senha nova. Use a senha temporária enviada pelo admin.'
          : 'Defina uma nova senha para sua conta.'
      }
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
          <label className="font-display text-xl font-semibold text-white sm:text-2xl">
            {mustChange ? 'Senha temporária' : 'Senha atual'}
          </label>
          <input
            type="password"
            className="liga-input-dark mt-3"
            placeholder={mustChange ? 'Cole a senha temporária' : 'Senha atual'}
            {...register('currentPassword')}
          />
          {errors.currentPassword && <p className="mt-2 text-sm text-red-400">{errors.currentPassword.message}</p>}
        </div>
        <div>
          <label className="font-display text-xl font-semibold text-white sm:text-2xl">Nova senha</label>
          <input type="password" className="liga-input-dark mt-3" placeholder="Mínimo 6 caracteres" {...register('newPassword')} />
          {errors.newPassword && <p className="mt-2 text-sm text-red-400">{errors.newPassword.message}</p>}
        </div>
        <div>
          <label className="font-display text-xl font-semibold text-white sm:text-2xl">Confirmar nova senha</label>
          <input type="password" className="liga-input-dark mt-3" placeholder="Repita a nova senha" {...register('confirmPassword')} />
          {errors.confirmPassword && <p className="mt-2 text-sm text-red-400">{errors.confirmPassword.message}</p>}
        </div>
        <button type="submit" disabled={mutation.isPending || Boolean(successMsg)} className="liga-btn-primary w-full disabled:opacity-60">
          {mutation.isPending ? <Loader2 className="mx-auto h-6 w-6 animate-spin" /> : 'Salvar nova senha'}
        </button>
      </form>
    </FigmaAuthShell>
  );
}
