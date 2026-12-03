import { useEffect, useMemo, useRef, useState } from 'react';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PlanoContaRow, { COLUNAS_PLANO } from '@/components/classificacao/PlanoContaRow';
import PlanoGrupoCabecalho from '@/components/classificacao/PlanoGrupoCabecalho';
import PlanoNovoGrupo from '@/components/classificacao/PlanoNovoGrupo';
import PlanoMoverBarra from '@/components/classificacao/PlanoMoverBarra';
import { slugify } from '@/lib/classificacaoUnificada';
import { grupoDa, nomeSemCodigo, proximosCodigos } from '@/lib/planoContasGrupos';

export default function PlanoContasTable({ itens, grupos, tipos, centros, onSave, onCriar }) {
  const [drafts, setDrafts] = useState({});
  const [selecionadas, setSelecionadas] = useState(new Set());
  const [saving, setSaving] = useState(false);
  const sujos = useRef(new Set());
  // Recarregar do servidor não apaga edições ainda não aplicadas
  useEffect(() => setDrafts(atual => Object.fromEntries(itens.map(item => [item.id, sujos.current.has(item.id) && atual[item.id] ? atual[item.id] : item]))), [itens]);
  const contas = useMemo(() => Object.values(drafts).sort((a, b) => a.ordem - b.ordem), [drafts]);
  const numeros = new Set(grupos.map(([n]) => n));
  const semGrupo = contas.filter(item => !numeros.has(grupoDa(item)));
  const pendentes = sujos.current.size;

  const alterar = (id, dados) => { sujos.current.add(id); setDrafts(atual => ({ ...atual, [id]: dados })); };
  const selecionar = (id, marcar) => setSelecionadas(atual => { const s = new Set(atual); marcar ? s.add(id) : s.delete(id); return s; });
  const selecionarGrupo = (lista, marcar) => setSelecionadas(atual => { const s = new Set(atual); lista.forEach(c => marcar ? s.add(c.id) : s.delete(c.id)); return s; });

  function mover(ids, numero) {
    setDrafts(atual => {
      const movidas = ids.filter(id => grupoDa(atual[id]) !== numero);
      const codigos = proximosCodigos(Object.values(atual), numero, movidas.length);
      const prox = { ...atual };
      movidas.forEach((id, i) => { sujos.current.add(id); prox[id] = { ...atual[id], rotulo: `${codigos[i].codigo} ${nomeSemCodigo(atual[id].rotulo)}`, ordem: codigos[i].ordem }; });
      return prox;
    });
    setSelecionadas(new Set());
  }

  async function novaConta(numero, nome) {
    const [{ codigo, ordem }] = proximosCodigos(contas, numero);
    await onCriar({ eixo: 'categoria', chave: slugify(nome), rotulo: `${codigo} ${nome}`, ordem, nivel: 'base', ativo: true, perfis_permitidos: ['admin', 'user'], naturezas_vinculadas: [], centros_custo_vinculados: [], natureza_vinculada: '' });
  }

  async function aplicar() { setSaving(true); await onSave(contas); sujos.current.clear(); setSaving(false); }

  const secao = (numero, nome, lista, criar) => <section key={numero}>
    <PlanoGrupoCabecalho numero={numero} nome={nome} total={lista.length} selecionadas={lista.filter(c => selecionadas.has(c.id)).length} onSelecionarTodas={m => selecionarGrupo(lista, m)} onNovaConta={criar ? novaConta : null} />
    {lista.length ? lista.map(item => <PlanoContaRow key={item.id} item={item} tipos={tipos} centros={centros} grupos={grupos} selecionada={selecionadas.has(item.id)} onSelecionar={selecionar} onChange={alterar} onMover={mover} />) : <p className="border-b px-4 py-3 text-sm text-muted-foreground">Nenhuma conta neste grupo.</p>}
  </section>;

  return <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/30 px-4 py-3">
      <div><h2 className="font-semibold">Plano de Contas</h2><p className="text-xs text-muted-foreground">Edite, mova ou agrupe contas e aplique todas as alterações de uma vez. A chave de cada conta não muda, então o histórico continua classificado.</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <PlanoNovoGrupo proximoNumero={Math.max(0, ...grupos.map(([n]) => n)) + 1} onCriar={onCriar} />
        <Button onClick={aplicar} disabled={saving}><Save />{saving ? 'Aplicando…' : `Aplicar alterações${pendentes ? ` (${pendentes})` : ''}`}</Button>
      </div>
    </div>
    <PlanoMoverBarra quantidade={selecionadas.size} grupos={grupos} onMover={numero => mover([...selecionadas], numero)} onLimpar={() => setSelecionadas(new Set())} />
    <div className={`hidden gap-3 border-b bg-muted/50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground lg:grid ${COLUNAS_PLANO}`}><span /><span>Código</span><span>Conta</span><span>Natureza econômica</span><span>Centro de custo</span><span>Grupo</span><span>Status</span></div>
    {grupos.map(([numero, nome]) => secao(numero, nome, contas.filter(item => grupoDa(item) === numero), true))}
    {semGrupo.length > 0 && secao('—', 'SEM GRUPO (mova para um grupo)', semGrupo, false)}
  </div>;
}