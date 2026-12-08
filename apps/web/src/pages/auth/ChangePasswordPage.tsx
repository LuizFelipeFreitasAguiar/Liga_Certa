import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { FigmaAuthShell } from '@/components/layout/FigmaAuthShell';
import { getAuthUser, setAuthUser, isAuthenticated } from '@/utils/auth';
import { useEffect } from 'react';
import api from '@/api/client';

const schema = z
  .object({
    currentPassword: z.string().optional(),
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

  useEffect(() => {
    if (!isAuthenticated()) navigate('/login', { replace: true });
  }, [navigate]);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      api.post('/auth/change-password', {
        currentPassword: data.currentPassword || undefined,
        newPassword: data.newPassword,
      }),
    onSuccess: () => {
      if (user) setAuthUser({ ...user, mustChangePassword: false });
      navigate('/dashboard', { replace: true });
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
      <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-5">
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
        {mutation.isError && (
          <p className="text-sm text-red-400">
            {(mutation.error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
              'Não foi possível alterar a senha.'}
          </p>
        )}
        <button type="submit" disabled={mutation.isPending} className="liga-btn-primary w-full disabled:opacity-60">
          {mutation.isPending ? <Loader2 className="mx-auto h-6 w-6 animate-spin" /> : 'Salvar nova senha'}
        </button>
      </form>
    </FigmaAuthShell>
  );
}
