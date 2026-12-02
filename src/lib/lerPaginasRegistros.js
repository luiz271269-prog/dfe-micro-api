export async function lerPaginasRegistros(buscar) {
  const registros = [];
  let cursor;
  for (;;) {
    const pagina = await buscar({ limit: 250, ...(cursor ? { cursor } : {}) });
    registros.push(...pagina.items);
    if (!pagina.has_more) return registros;
    if (!pagina.next_cursor || pagina.next_cursor === cursor) throw new Error('Não foi possível concluir a leitura dos registros.');
    cursor = pagina.next_cursor;
  }
}

// O calendário agrupa cartões pelo primeiro cadastro de cada nome na ordem original.
export async function lerCartoesEmOrdemOriginal(entidade) {
  const registros = [];
  const limite = 250;
  for (let offset = 0; ; offset += limite) {
    const pagina = await entidade.list(undefined, limite, offset);
    registros.push(...pagina);
    if (pagina.length < limite) return registros;
  }
}