import { useState } from 'react';
import { FolderPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function PlanoNovoGrupo({ proximoNumero, onCriar }) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [saving, setSaving] = useState(false);
  async function criar() {
    if (!nome.trim()) return;
    setSaving(true);
    await onCriar({ eixo: 'grupo', chave: `grupo_${proximoNumero}`, rotulo: nome.trim().toUpperCase(), ordem: proximoNumero, nivel: 'base', ativo: true, perfis_permitidos: ['admin', 'user'], naturezas_vinculadas: [], centros_custo_vinculados: [] });
    setSaving(false); setNome(''); setAberto(false);
  }
  if (!aberto) return <Button variant="outline" onClick={() => setAberto(true)}><FolderPlus />Novo grupo</Button>;
  return <div className="flex items-center gap-2">
    <span className="font-mono text-sm font-semibold text-primary">{proximoNumero}.</span>
    <Input autoFocus className="w-56" value={nome} onChange={e => setNome(e.target.value)} onKeyDown={e => e.key === 'Enter' && criar()} placeholder="Nome do grupo" />
    <Button onClick={criar} disabled={saving || !nome.trim()}>{saving ? 'Criando…' : 'Criar'}</Button>
    <Button variant="ghost" onClick={() => setAberto(false)}>Cancelar</Button>
  </div>;
}