// Keep the original path format for single photos, and a versioned pair in the same
// text column so existing items and storage policies do not need a migration.
const prefix = 'portfolio-pair:v1:';
const allowed = ['image/jpeg','image/png','image/webp'];
const maxEncoded = Math.ceil(8 * 1024 * 1024 / 3) * 4;
export function parsePortfolioMedia(key) {
    if(typeof key!=='string'||!key)return {mode:'single',single:null};
    if(!key.startsWith(prefix))return {mode:'single',single:key};
    try {
        const data=JSON.parse(key.slice(prefix.length));
        const path=value=>typeof value==='string'&&value.length>0&&value.length<512&&!value.startsWith(prefix)?value:null;
        return {mode:'pair',before:path(data.before),after:path(data.after)};
    }catch{return {mode:'pair',before:null,after:null};}
}
const pack=(before,after)=>prefix+JSON.stringify({before,after});
/** @param {Record<string, any>} input @param {string | null} [current] */
export function planPortfolioMedia(input, current = null) {
    const existing=parsePortfolioMedia(current);
    const changing = input.image_mode!==undefined || input.before!==undefined || input.after!==undefined || input.file!==undefined || input.image!==undefined;
    if(!changing&&current)return null;
    const mode=input.image_mode??(existing.mode==='pair'?'pair':'single');
    if(!['single','pair'].includes(mode))throw Error('Selecione foto simples ou Antes e depois.');
    function file(value) {
        if(value===undefined||value===null)return null;
        if(!value||!allowed.includes(value.type)||typeof value.base64!=='string'||!value.base64.length||value.base64.length>maxEncoded)
            throw Error('Use imagens JPG, PNG ou WebP de até 8 MB cada.');
        return value;
    }
    if(mode==='single'){
        const single = file(input.file??input.image) || (existing.mode==='pair'?existing.after||existing.before:existing.single);
        if(!single)throw Error('Selecione uma imagem.');
        return {mode,single};
    }
    const before = file(input.before) || (existing.mode==='pair'?existing.before:null);
    const after = file(input.after) || (existing.mode==='pair'?existing.after:existing.single);
    if(!before||!after)throw Error('Selecione as duas imagens: Antes e Depois.');
    return {mode,before,after};
}
export async function savePortfolioMedia(plan, upload, added) {
    const keyFor=async value=>{
        if(typeof value==='string')return value;
        const key=await upload(value);
        added.push(key);
        return key;
    };
    if(plan.mode==='single')return keyFor(plan.single);
    return pack(await keyFor(plan.before),await keyFor(plan.after));
}
export async function portfolioImageUrls(key, sign) {
    const media=parsePortfolioMedia(key);
    if(media.mode==='single')return {image_mode:'single',image_url:media.single?await sign(media.single):null};
    const [before,after]=await Promise.all([media.before?sign(media.before):null,media.after?sign(media.after):null]);
    return {image_mode:'pair',before_url:before,after_url:after,image_url:after||before};
}
