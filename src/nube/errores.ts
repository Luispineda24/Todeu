import type { Clave } from '../idioma';

/** Traduce los errores de Supabase a algo que la persona pueda resolver. */
export function textoDeError(error: unknown): Clave {
  const e = error as { code?: string; name?: string; message?: string; status?: number } | null;
  switch (e?.code) {
    case 'otp_expired':
      return 'errorCodigo';
    case 'over_email_send_rate_limit':
    case 'over_sms_send_rate_limit':
    case 'over_request_rate_limit':
      return 'errorEspera';
    case 'email_exists':
    case 'phone_exists':
    case 'user_already_exists':
      return 'errorYaExiste';
    case 'email_address_invalid':
    case 'email_address_not_authorized':
      return 'errorCorreo';
    case 'sms_send_failed':
    case 'phone_provider_disabled':
    case 'email_provider_disabled':
    case 'provider_disabled':
      return 'errorEntrada';
  }
  switch (e?.message) {
    case 'cambio':
      return 'errorCambio';
    case 'no_existe':
      return 'errorNoExiste';
    case 'incompleto':
    case 'fecha':
      return 'terminosIncompletos';
    case 'muchos_cambios':
      return 'errorEspera';
  }
  if (e?.name === 'AuthRetryableFetchError' || /network|fetch/i.test(e?.message ?? '')) return 'errorConexion';
  return 'errorCuenta';
}
