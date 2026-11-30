import { useEffect, useState } from 'react';
import { FileImage } from 'lucide-react';
import { base44 } from '@/api/base44Client';

// Mesma regra do card do cartão: miniatura do print e abertura do original.
export default function MiniaturaDocumento({ arquivo, nome, titulo, onAbrir, largura = 'w-9 h-11' }) {
  const isImagem = !!arquivo && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(nome || arquivo.url || '');
  const [thumb, setThumb] = useState(null);
  const [abrindo, setAbrindo] = useState(false);

  useEffect(() => {
    let ativo = true;
    setThumb(null);
    if (!isImagem) return;
    if (!arquivo.uri) { setThumb(arquivo.url); return; }
    base44.integrations.Core.CreateFileSignedUrl({ file_uri: arquivo.uri, expires_in: 3600 })
      .then((r) => { if (ativo) setThumb(r.signed_url); })
      .catch(() => {});
    return () => { ativo = false; };
  }, [arquivo?.uri, arquivo?.url, isImagem]);

  if (!arquivo) {
    return (
      <span className={`${largura} rounded-md bg-white border border-dashed border-slate-200 flex items-center justify-center shrink-0`} title="Sem documento">
        <FileImage className="w-3.5 h-3.5 text-slate-300" />
      </span>
    );
  }

  async function abrir() {
    setAbrindo(true);
    try {
      const url = arquivo.uri
        ? (await base44.integrations.Core.CreateFileSignedUrl({ file_uri: arquivo.uri, expires_in: 3600 })).signed_url
        : arquivo.url;
      onAbrir({ url, nome, titulo });
    } finally {
      setAbrindo(false);
    }
  }

  return (
    <button
      type="button"
      onClick={abrir}
      disabled={abrindo}
      title="Ver o documento original"
      className={`${largura} shrink-0 rounded-md bg-white border border-slate-300 shadow-sm overflow-hidden flex items-center justify-center hover:ring-2 hover:ring-primary/40 transition disabled:opacity-60`}>
      {thumb ? <img src={thumb} alt="Fatura" className="w-full h-full object-cover" /> : <FileImage className="w-3.5 h-3.5 text-slate-400" />}
    </button>
  );
}