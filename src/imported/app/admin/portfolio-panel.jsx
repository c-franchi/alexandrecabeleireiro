import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
import { useEffect, useRef, useState } from 'react';
import { useConfirmAction } from '@/imported/app/confirm-action';

const accept='image/jpeg,image/png,image/webp';
export default function PortfolioPanel() {
    const [items,setItems]=useState([]),[services,setServices]=useState([]);
    const [title,setTitle]=useState(''),[category,setCategory]=useState(''),[alt,setAlt]=useState(''),[order,setOrder]=useState('0');
    const [message,setMessage]=useState(''),[editing,setEditing]=useState(null),[customCategory,setCustomCategory]=useState(false);
    const [pair,setPair]=useState(false),[photos,setPhotos]=useState({}),[busy,setBusy]=useState(false),[fileVersion,setFileVersion]=useState(0);
    const saving=useRef(false),formAnchor=useRef(null),{confirm,dialog}=useConfirmAction();
    const serviceCategories=[...new Set(services.filter(service=>service.active).map(service=>service.name))];
    const categorySelection=customCategory||(category&&!serviceCategories.includes(category))?'__other__':category;
    async function load() {
        try{
            const [response,serviceResponse]=await Promise.all([fetch('/api/admin/portfolio'),fetch('/api/admin/services')]);
            const [data,serviceData]=await Promise.all([response.json(),serviceResponse.json()]);
            if(Array.isArray(data))setItems(data);else throw Error(data.error);
            if(Array.isArray(serviceData))setServices(serviceData);
        }catch{setMessage('Não foi possível carregar o portfólio. Tente novamente.');}
    }
    useEffect(()=>{void load();},[]);
    function clearPhotos(){setPhotos({});setFileVersion(value=>value+1);}
    function edit(item) {
        setEditing(item);setTitle(item.title);setCategory(item.category);setCustomCategory(!serviceCategories.includes(item.category));
        setAlt(item.alt_text);setOrder(String(item.sort_order));setPair(item.image_mode==='pair');clearPhotos();setMessage('');
        formAnchor.current?.focus();
    }
    function reset() {
        setEditing(null);setTitle('');setCategory('');setCustomCategory(false);setAlt('');setOrder('0');setPair(false);clearPhotos();
    }
    function changeMode(enabled){setPair(enabled);clearPhotos();setMessage('');}
    async function save(event) {
        event.preventDefault();
        if(saving.current)return;
        const pairExists=editing?.image_mode==='pair';
        if(pair&&((!photos.before&&!pairExists)||(!photos.after&&!editing))){
            setMessage('Selecione as duas imagens: Antes e Depois.');return;
        }
        if(!pair&&!editing&&!photos.file){setMessage('Selecione uma imagem.');return;}
        saving.current=true;setBusy(true);setMessage('');
        try {
            const form=new FormData();
            form.set('title',title);form.set('category',category);form.set('alt_text',alt);form.set('sort_order',order||'0');
            form.set('image_mode',pair?'pair':'single');
            if(editing)form.set('id',editing.id);
            for(const key of pair?['before','after']:['file'])if(photos[key])form.set(key,photos[key]);
            const response=await fetch('/api/admin/portfolio',{method:editing?'PATCH':'POST',body:form});
            const data=await response.json();
            if(!response.ok)throw Error(data.error||'Falha ao salvar.');
            reset();setMessage('Trabalho salvo.');void load();
        }catch(error){setMessage(error instanceof Error?error.message:'Falha ao salvar.');}
        finally{saving.current=false;setBusy(false);}
    }
    async function toggle(item) {
        const response=await fetch('/api/admin/portfolio',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id:item.id,active:!item.active})});
        setMessage(response.ok?'Visibilidade atualizada.':'Falha ao atualizar.');void load();
    }
    async function remove(item) {
        if(!await confirm({title:'Excluir trabalho?',description:`“${item.title}” e suas fotos serão removidos do portfólio.`,confirmLabel:'Excluir trabalho',danger:true}))return;
        const response=await fetch('/api/admin/portfolio',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({id:item.id})});
        setMessage(response.ok?'Trabalho removido.':'Falha ao remover.');
        if(response.ok){if(editing?.id===item.id)reset();void load();}
    }
    function picker(field,label,current,required) {
        return <label key={field} className="portfolio-photo-input">{label}
            {current&&<img src={current} className="portfolio-photo-preview" alt={`${label}: imagem atual`} loading="lazy"/>}
            <input type="file" required={required} accept={accept} disabled={busy} onChange={e=>setPhotos(value=>({...value,[field]:e.target.files?.[0]||null}))}/>
        </label>;
    }
    const existingPair=editing?.image_mode==='pair';
    return <>{dialog}<section className="form-panel full">
        <h2>Portfólio</h2><p className="muted">As fotos visíveis aparecem na página inicial. Publique apenas fotos autorizadas.</p>
        <form className="stack" onSubmit={save} aria-busy={busy}>
            <h3 ref={formAnchor} tabIndex={-1}>{editing?'Editar trabalho':'Adicionar trabalho'}</h3>
            <label>Título<input required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/></label>
            <div className="admin-form-two"><div className="stack">
                <label>Categoria<select required value={categorySelection} onChange={e=>{const other=e.target.value==='__other__';setCustomCategory(other);setCategory(other?'':e.target.value);}}><option value="" disabled>Selecione o tipo de serviço</option>{serviceCategories.map(name=><option key={name} value={name}>{name}</option>)}<option value="__other__">Outro (digitar)</option></select></label>
                {categorySelection==='__other__'&&<label>Outra categoria<input required maxLength={60} value={category} onChange={e=>setCategory(e.target.value)}/></label>}
            </div><label>Ordem de exibição<input type="number" value={order} onChange={e=>setOrder(e.target.value)} min={-10000} max={10000}/></label></div>
            <label>Descrição da imagem<input maxLength={200} value={alt} onChange={e=>setAlt(e.target.value)}/></label>
            <label className="admin-checkbox"><input type="checkbox" checked={pair} disabled={busy} onChange={e=>changeMode(e.target.checked)}/>Antes e depois</label>
            <div key={fileVersion} className={pair?'admin-form-two':'stack'}>
                {pair?<>{picker('before','Foto de Antes',existingPair?editing.before_url:null,!existingPair)}{picker('after','Foto de Depois',existingPair?editing.after_url:editing?.image_url,!editing)}</>:picker('file','Foto simples',existingPair?editing.after_url||editing.before_url:editing?.image_url,!editing)}
            </div>
            <p className="muted">{pair?'As duas fotos alternam na página inicial.':'Uma foto aparece na página inicial.'} JPG, PNG ou WebP de até 8 MB por foto.</p>
            {editing&&!existingPair&&pair&&<p className="muted">A foto atual será mantida como Depois se você não escolher outra.</p>}
            {existingPair&&!pair&&<p className="muted">A foto de Depois será usada como foto simples, a menos que você escolha outra.</p>}
            <div className="admin-row-actions"><Button className="button" type="submit" disabled={busy}>{busy?'Salvando…':editing?'Salvar alterações':'Adicionar trabalho'}</Button>{editing&&<Button type="button" onClick={reset} disabled={busy}>Cancelar edição</Button>}</div>
        </form>
        {message&&<p role="status">{message}</p>}
        <ul className="admin-list">{items.map(item=><li key={item.id}><div><strong>{item.title}</strong><p className="muted">{item.category} · ordem {item.sort_order} · {item.image_mode==='pair'?'Antes e depois':'Foto simples'} · {item.active?'Visível':'Oculto'}</p></div><div className="admin-row-actions"><Button type="button" disabled={busy} onClick={()=>edit(item)}>Editar</Button><Button type="button" disabled={busy} onClick={()=>void toggle(item)}>{item.active?'Ocultar':'Exibir'}</Button><Button type="button" disabled={busy} onClick={()=>void remove(item)}>Excluir</Button></div></li>)}</ul>
    </section></>;
}
