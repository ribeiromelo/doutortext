import type { Shortcut, ShortcutProvider } from './slash-menu'

export function createShortcuts(options: {beforeSave: (id: number) => Promise<void>}): ShortcutProvider {
  let cache: Shortcut[] | null=null,at=0,pending: Promise<Shortcut[]> | null=null
  async function request(path: string,init: RequestInit={}) {
    const res=await fetch('/api'+path,{...init,headers:{'Content-Type':'application/json'}}),data=await res.json()
    if(!res.ok)throw Error(data.error || 'Não foi possível carregar os modelos.')
    return data
  }
  async function list() {
    if(cache && Date.now()-at<10000)return cache
    if(!pending)pending=request('/shortcuts').then(d=>{cache=d.shortcuts;at=Date.now();return cache!}).finally(()=>{pending=null})
    return pending
  }
  const dialog=document.createElement('dialog');dialog.className='dt-model-dialog';dialog.setAttribute('aria-labelledby','dt-model-title')
  dialog.innerHTML='<header><div><h2 id="dt-model-title">Meus modelos</h2><p>Associe um comando a uma nota sua. Digite / no editor para inserir seu conteúdo.</p></div><button type="button" data-close aria-label="Fechar modelos">×</button></header><p class="dt-model-feedback" role="status"></p><form><label>Comando<span class="dt-model-command">/<input name="command" placeholder="evolucao" pattern="[a-z0-9][a-z0-9_-]{0,39}" maxlength="40" required autocomplete="off"></span></label><label>Nota usada como modelo<select name="source" required></select></label><p>Edite a nota original para atualizar o modelo. A inserção não altera a nota original. Um comando existente será reassociado à nota selecionada.</p><button type="submit">Salvar atalho</button></form><section aria-label="Atalhos cadastrados"></section>'
  document.body.append(dialog)
  const form=dialog.querySelector('form')!,command=form.elements.namedItem('command') as HTMLInputElement,source=form.elements.namedItem('source') as HTMLSelectElement
  const feedback=dialog.querySelector<HTMLElement>('.dt-model-feedback')!,host=dialog.querySelector('section')!,submit=form.querySelector('button')!
  let locked=false
  dialog.querySelector('[data-close]')!.addEventListener('click',()=>dialog.close())
  dialog.addEventListener('close',()=>{cache=null})
  function render(items: Shortcut[]) {
    host.replaceChildren()
    if(!items.length){const empty=document.createElement('p');empty.textContent='Nenhum modelo cadastrado. Você pode usar /evolucao ou /admissao, por exemplo.';host.append(empty)}
    for(const item of items){
      const row=document.createElement('div'),label=document.createElement('span');label.textContent='/'+item.command+' · '+item.title
      const edit=document.createElement('button');edit.type='button';edit.textContent='Editar';edit.onclick=()=>{command.value=item.command;source.value=String(item.note_id);command.focus()}
      const remove=document.createElement('button');remove.type='button';remove.textContent='Remover atalho';remove.onclick=async()=>{
        if(locked)return;locked=true;remove.disabled=true
        try{await request('/shortcuts/'+encodeURIComponent(item.command),{method:'DELETE'});cache=null;render(await list());feedback.textContent='Atalho removido. A nota original foi mantida.'}catch(e){feedback.textContent=(e as Error).message}finally{locked=false;remove.disabled=false}
      };row.append(label,edit,remove);host.append(row)
    }
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(locked||!form.reportValidity())return
    locked=true;submit.disabled=true;feedback.textContent='Salvando atalho…'
    const id=Number(source.value),alias=command.value
    try{await options.beforeSave(id);await request('/shortcuts',{method:'POST',body:JSON.stringify({command:alias,note_id:id})});cache=null;render(await list());feedback.textContent='Atalho salvo. Use /'+alias+' no editor.';form.reset()}
    catch(e){feedback.textContent=(e as Error).message}finally{locked=false;submit.disabled=false}
  })
  async function manage() {
    if(dialog.open)return
    dialog.showModal();cache=null;feedback.textContent='Carregando seus modelos…';submit.disabled=true;host.replaceChildren();source.replaceChildren()
    try{const [items,data]=await Promise.all([list(),request('/shortcuts/sources')]);for(const note of data.notes){const option=new Option(note.title || 'Sem título',String(note.id));source.add(option)}render(items);feedback.textContent=data.notes.length?'':'Crie uma nota com seu texto antes de cadastrar um modelo.';submit.disabled=!data.notes.length}
    catch(e){feedback.textContent=(e as Error).message}
  }
  return {list,manage:()=>void manage(),load:async id=>(await request('/notes/'+id)).note.content || ''}
}
