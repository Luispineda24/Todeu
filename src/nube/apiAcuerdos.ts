import type { SupabaseClient } from '@supabase/supabase-js';

import type { Acuerdo, Terminos } from '../dominio/acuerdo';

interface Fila extends Omit<Acuerdo, 'pagoId'> {
  pago_id: string;
}

const aAcuerdo = ({ id, token, pago_id, nombre, para, monto, cuotas, frecuencia, primera, estado, turno, revision }: Fila): Acuerdo => ({
  id, token, pagoId: pago_id, nombre, para, monto, cuotas, frecuencia, primera, estado, turno, revision,
});

export interface NuevoAcuerdo {
  pagoId: string;
  nombre: string;
  de: string;
  para: string;
  terminos: Terminos | null;
}

export function acuerdosDe(cliente: SupabaseClient) {
  return {
    async listar(): Promise<Acuerdo[]> {
      const { data, error } = await cliente.from('acuerdos').select('*').neq('estado', 'cancelado').gt('vence_en', new Date().toISOString());
      if (error) throw error;
      return (data as Fila[]).map(aAcuerdo);
    },
    async crear(n: NuevoAcuerdo): Promise<Acuerdo> {
      const { data, error } = await cliente.rpc('crear_acuerdo', {
        p_pago_id: n.pagoId,
        p_nombre: n.nombre,
        p_de: n.de,
        p_para: n.para,
        p_monto: n.terminos?.monto ?? null,
        p_cuotas: n.terminos?.cuotas ?? null,
        p_frecuencia: n.terminos?.frecuencia ?? null,
        p_primera: n.terminos?.primera ?? null,
      });
      if (error) throw error;
      return aAcuerdo(data as Fila);
    },
    /** Sin términos acepta los que están; con términos propone otros. */
    async responder(a: Acuerdo, terminos: Terminos | null): Promise<Acuerdo> {
      const { data, error } = await cliente.rpc('responder_mi_acuerdo', {
        p_id: a.id,
        p_revision: a.revision,
        p_accion: terminos ? 'proponer' : 'aceptar',
        p_monto: terminos?.monto ?? null,
        p_cuotas: terminos?.cuotas ?? null,
        p_frecuencia: terminos?.frecuencia ?? null,
        p_primera: terminos?.primera ?? null,
      });
      if (error) throw error;
      return aAcuerdo(data as Fila);
    },
    async cancelar(id: string): Promise<void> {
      const { error } = await cliente.rpc('cancelar_acuerdo', { p_id: id });
      if (error) throw error;
    },
  };
}
