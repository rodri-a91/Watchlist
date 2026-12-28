// Cambiar una fila que ya no existe (borrada desde otro dispositivo) no es un error para
// Supabase: cambia 0 filas y ya está. Esto lo convierte en uno, para no decir "guardado".
// La consulta tiene que terminar en .select('id').
export const ROW_GONE = 'ROW_GONE';

interface Result { data: unknown[] | null; error: { code?: string; message: string } | null }

export async function expectRow(query: PromiseLike<Result>): Promise<{ error: Result['error'] }> {
  const { data, error } = await query;
  if (error) return { error };
  if (data?.length) return { error: null };
  return { error: { code: ROW_GONE, message: 'ya no está en tu lista (puede que la borraras en otro dispositivo).' } };
}
