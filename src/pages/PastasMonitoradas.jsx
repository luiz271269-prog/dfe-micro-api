import { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Play, Loader2, FileText, ExternalLink } from 'lucide-react';
import PageHeader from '@/components/shared/PageHeader';
import PastaMonitoradaCard from '@/components/drive/PastaMonitoradaCard';
import AdicionarPastaCard from '@/components/drive/AdicionarPastaCard';
import { varreduraDiariaDrive } from '@/functions/varreduraDiariaDrive';
import { formatDate } from '@/lib/formatters';
import { lerPaginasRegistros } from '@/lib/lerPaginasRegistros';

export default function PastasMonitoradas() {
  const [configs, setConfigs] = useState([]);
  const [tiposUsados, setTiposUsados] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erroConfigs, setErroConfigs] = useState(null);
  const [erroMais, setErroMais] = useState(null);
  const versao = useRef(0);
  const [comprovantes, setComprovantes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rodando, setRodando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const pastas = base44.entities.ConfigDrivePastaXML;
  const buscarPastas = (proximo) => pastas.list({ sort: '-created_date', limit: 25, ...(proximo ? { cursor: proximo } : {}) });

  async function load() {
    const atual = ++versao.current;
    setLoading(true);
    setErroConfigs(null);
    setErroMais(null);
    setCarregandoMais(false);
    try {
      const [pagina, tipos, inbox] = await Promise.all([
        buscarPastas(),
        lerPaginasRegistros(options => pastas.list({ ...options, distinct: 'tipo_pasta' })),
        base44.entities.ComprovanteInbox.filter({ status: 'novo' }, '-modificado_em', 50),
      ]);
      if (atual !== versao.current) return;
      setConfigs(pagina.items);
      setCursor(pagina.has_more ? pagina.next_cursor : null);
      setTiposUsados(tipos);
      setComprovantes(inbox || []);
    } catch (e) {
      if (atual === versao.current) setErroConfigs(e.message);
    } finally {
      if (atual === versao.current) setLoading(false);
    }
  }

  async function carregarMais() {
    if (!cursor || carregandoMais) return;
    const atual = versao.current;
    setCarregandoMais(true);
    setErroMais(null);
    try {
      const pagina = await buscarPastas(cursor);
      if (atual !== versao.current) return;
      setConfigs(anteriores => [...anteriores, ...pagina.items]);
      setCursor(pagina.has_more ? pagina.next_cursor : null);
    } catch (e) {
      if (atual === versao.current) setErroMais(e.message);
    } finally {
      if (atual === versao.current) setCarregandoMais(false);
    }
  }

  useEffect(() => { load(); return () => { versao.current++; }; }, []);

  async function rodarAgora() {
    setRodando(true);
    setResultado(null);
    try {
      const res = await varreduraDiariaDrive({});
      const data = res?.data || res;
      setResultado(data);
      await load();
    } catch (e) {
      setResultado({ error: e.message });
    }
    setRodando(false);
  }

  if (loading) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6">
      <PageHeader title="Pastas Monitoradas" subtitle="Vincule as pastas uma vez. A automação varre todo dia às 10h e importa só o que é novo.">
        <Button onClick={rodarAgora} disabled={rodando} className="gap-2">
          {rodando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          Varrer agora
        </Button>
      </PageHeader>

      {resultado && (
        <div className={`rounded-xl p-4 mb-6 text-sm ${resultado.error ? 'bg-rose-50 border border-rose-200 text-rose-800' : 'bg-emerald-50 border border-emerald-200 text-emerald-800'}`}>
          {resultado.error ? (
            <p>Erro: {resultado.error}</p>
          ) : (
            <div className="space-y-1">
              {(resultado.resultados || []).map((r, i) => (
                <p key={i}>
                  📂 <span className="font-semibold">{r.folder_name || r.tipo}</span>: {r.erro ? `erro — ${r.erro}` : `${r.novos} novos · ${r.ok} processados${r.erros ? ` · ${r.erros} erros` : ''}`}
                </p>
              ))}
              {(!resultado.resultados || resultado.resultados.length === 0) && <p>{resultado.mensagem || 'Nada para processar.'}</p>}
            </div>
          )}
        </div>
      )}

      {erroConfigs ? (
        <div className="mb-8 space-y-2">
          <p className="text-sm text-destructive" role="alert">Não foi possível carregar as pastas: {erroConfigs}</p>
          <Button variant="outline" onClick={load}>Tentar novamente</Button>
        </div>
      ) : (
        <div className="mb-8 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {configs.map(cfg => (
              <PastaMonitoradaCard key={cfg.id} config={cfg} onChange={load} />
            ))}
            <AdicionarPastaCard tiposUsados={tiposUsados} onChange={load} />
          </div>
          {erroMais && <p className="text-sm text-destructive" role="alert">Não foi possível carregar mais pastas: {erroMais}</p>}
          {cursor && <Button variant="outline" onClick={carregarMais} disabled={carregandoMais}>{carregandoMais ? 'Carregando…' : 'Carregar mais pastas'}</Button>}
        </div>
      )}

      <div>
        <h2 className="text-lg font-bold text-foreground mb-3">Comprovantes novos no inbox ({comprovantes.length})</h2>
        {comprovantes.length === 0 ? (
          <div className="bg-muted/40 border rounded-xl p-8 text-center text-sm text-muted-foreground">
            Nenhum comprovante novo. Os arquivos importados da pasta de comprovantes aparecem aqui.
          </div>
        ) : (
          <div className="space-y-2">
            {comprovantes.map(c => (
              <a
                key={c.id}
                href={c.drive_file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 bg-card border rounded-xl p-3 hover:bg-muted/40 transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <FileText className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground truncate">{c.nome_arquivo}</p>
                  <p className="text-[11px] text-muted-foreground">{c.modificado_em ? formatDate(c.modificado_em.slice(0, 10)) : ''}</p>
                </div>
                <ExternalLink className="w-4 h-4 text-muted-foreground shrink-0" />
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}