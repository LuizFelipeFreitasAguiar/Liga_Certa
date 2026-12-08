import type { AxiosError } from 'axios';

type ApiErrorBody = {
  message?: string;
  error?: string;
  code?: string;
};

/** Extrai mensagem amigável de erros da API / rede. */
export function getApiErrorMessage(error: unknown, fallback = 'Algo deu errado. Tente novamente.') {
  const ax = error as AxiosError<ApiErrorBody>;
  const status = ax?.response?.status;
  const msg = ax?.response?.data?.message || ax?.response?.data?.error;

  if (status === 401) {
    if (msg && /credenciais|unauthorized|invalid/i.test(msg)) {
      return 'E-mail ou senha incorretos.';
    }
    return msg || 'E-mail ou senha incorretos.';
  }
  if (status === 403) {
    return msg || 'Você não tem permissão para esta ação.';
  }
  if (status === 404) {
    return msg || 'Registro não encontrado.';
  }
  if (status === 409) {
    return msg || 'Este e-mail já está cadastrado.';
  }
  if (status === 400) {
    return msg || 'Dados inválidos. Verifique e tente novamente.';
  }
  if (status && status >= 500) {
    return msg || 'Erro no servidor. Tente novamente em instantes.';
  }
  if (ax?.code === 'ERR_NETWORK' || !ax?.response) {
    return 'Falha de conexão. Verifique sua internet e tente novamente.';
  }
  return msg || fallback;
}
