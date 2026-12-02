// A paginação por cursor ordena os registros de forma diferente da API original.
// Estes fluxos usam a ordem original para desempatar ou sequenciar gravações.
export async function lerPaginasOrdemOriginal(buscar) {
  const limite = 500;
  const registros = [];
  for (let offset = 0; ; offset += limite) {
    const pagina = await buscar(limite, offset);
    registros.push(...pagina);
    if (pagina.length < limite) return registros;
  }
}