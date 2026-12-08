import {Button} from '@/components/ui/button';
import {parseAttendanceMoney} from '@/imported/lib/attendance-pricing';
import {parseMaterialQuantity} from '@/imported/lib/attendance-extras';

const money=cents=>(cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const decimal=n=>String(n).replace('.',',');
export function draftItems(saved){
    if(Array.isArray(saved?.items))return saved.items.map((item,index)=>({
        key:'saved-'+index, kind:item.kind,id:item.id||'',label:item.label,
        textQty:item.kind==='supply'?decimal(item.quantity/1000):String(item.quantity),
        price: item.cents?decimal(item.cents/100):'',
    }));
    return saved?.extra_cents?[{key:'previous-extra',kind:'service',id:'',label:saved.extra_note||'Extra registrado anteriormente',textQty:'1',price:decimal(saved.extra_cents/100)}]:[];
}
export function validateDraft(lines,catalog,saved){
    const items=[], ids=new Set();
    let cents=0;
    for(const row of lines){
        if(row.kind==='service'){
            const value=parseAttendanceMoney(row.price),label=row.label.trim();
            if(label.length<2||!value)return {error:'Informe a descrição e o valor de cada serviço avulso.'};
            items.push({kind:'service',label,cents:value});cents+=value;
            continue;
        }
        const old=saved?.items?.find(i=>i.kind===row.kind&&i.id===row.id);
        const current=(row.kind==='product'?catalog.products:catalog.supplies).find(i=>i.id===row.id);
        const quantity=row.kind==='product'?(/^\d+$/.test(row.textQty)?Number(row.textQty):0):parseMaterialQuantity(row.textQty);
        if(!row.id||(!current&&!old)||!quantity||!Number.isSafeInteger(quantity))return {error:'Selecione o item de estoque e informe uma quantidade válida.'};
        if(ids.has(row.kind+':'+row.id))return {error:'Some a quantidade de cada item de estoque em uma única linha.'};
        ids.add(row.kind+':'+row.id);
        const stock=row.kind==='product'?current?.stock:current?.stock_milli;
        if(quantity>(stock||0)+(old?.quantity||0))return {error:`Estoque insuficiente: ${current?.name||old?.label}.`};
        if(row.kind==='product'){
            const price=old?.unit_cents??current.unit_cents;
            items.push({kind:'product',id:row.id,quantity,unit_cents:price});cents+=price*quantity;
        }else items.push({kind:'supply',id:row.id,quantity});
    }
    return {items,cents};
}
export default function AttendanceExtraItems({lines,setLines,catalog,saved,busy}){
    function add(kind) {setLines(rows=>[...rows,{key:crypto.randomUUID(),kind,id:'',label:'',price:'',textQty:'1'}]);}
    function edit(key,fields){setLines(rows=>rows.map(row=>row.key===key?{...row,...fields}:row));}
    return <fieldset className="attendance-extra-items stack">
      <legend>Produtos, insumos e serviços avulsos</legend>
      <p className="muted">Ao salvar, o estoque é atualizado. Registre só o que foi usado ou entregue. Insumos nesta lista são adicionais à receita do serviço.</p>
      {Boolean(saved?.extra_cents)&&!Array.isArray(saved.items)&&<p className="muted">O extra anterior não deu baixa. Confira a descrição e substitua por produto ou insumo se for o caso.</p>}
      {lines.map((line,index)=>{
        const old=saved?.items?.find(item=>item.kind===line.kind&&item.id===line.id), product=line.kind==='product';
        const options=product?catalog.products:catalog.supplies, item=options.find(option=>option.id===line.id);
        return <div className="attendance-extra-row stack" key={line.key}>
          <strong>{line.kind==='service'?'Serviço avulso':product?'Produto do estoque':'Insumo extra'} {index+1}</strong>
          {line.kind==='service'?<div className="admin-form-two"><label>Descrição do serviço avulso<input required maxLength={120} disabled={busy} value={line.label} onChange={e=>edit(line.key,{label:e.target.value})} placeholder="Ex.: finalização especial"/></label>
            <label>Valor do serviço avulso (R$)<input required inputMode="decimal" disabled={busy} value={line.price} onChange={e=>edit(line.key,{price:e.target.value})}/></label></div>:
            <div className="admin-form-two"><label>{product?'Produto':'Insumo'}<select required disabled={busy} value={line.id} onChange={e=>edit(line.key,{id:e.target.value})}><option value="">Selecione do estoque</option>
                {old&&!item&&<option value={old.id}>{old.label} · indisponível para aumentar</option>}
                {options.map(entry=><option key={entry.id} value={entry.id} disabled={(product?entry.stock:entry.stock_milli)<=0&&entry.id!==old?.id}>
                  {entry.name} · {product?`${entry.stock} un disponíveis`:`${decimal(entry.stock_milli/1000)} ${entry.unit} disponíveis`}</option>)}
            </select></label><label>{product?'Quantidade (un)':`Quantidade (${item?.unit||old?.unit||'unidade do insumo'})`}<input required inputMode={product?'numeric':'decimal'} disabled={busy} value={line.textQty} onChange={e=>edit(line.key,{textQty:e.target.value})}/></label>
            {product&&(item||old)&&<p>Preço unitário: <strong>{money(old?.unit_cents??item.unit_cents)}</strong></p>}
            {!product&&<p className="muted">Baixa sem cobrança adicional.</p>}</div>}
          <Button type="button" variant="outline" disabled={busy} onClick={()=>setLines(rows=>rows.filter(row=>row.key!==line.key))}>Remover item {index+1}</Button>
        </div>;
      })}
      <div className="admin-row-actions">
        {catalog.products.length>0&&<Button type="button" variant="outline" disabled={busy||lines.length>=30} onClick={()=>add('product')}>Adicionar produto</Button>}
        {catalog.supplies.length>0&&<Button type="button" variant="outline" disabled={busy||lines.length>=30} onClick={()=>add('supply')}>Adicionar insumo extra</Button>}
        <Button type="button" variant="outline" disabled={busy||lines.length>=30} onClick={()=>add('service')}>Adicionar serviço avulso</Button>
      </div>
      {!catalog.products.length&&!catalog.supplies.length&&<p className="muted">Nenhum item de estoque cadastrado para esta operação.</p>}
    </fieldset>;
}
