import type { Editor } from '@tiptap/core'

export type Shortcut = { command: string; note_id: number; title: string }
export type ShortcutProvider = { list: () => Promise<Shortcut[]>; load: (id: number) => Promise<string>; manage: () => void }

export function attachSlashMenu(editor: Editor, provider: ShortcutProvider, prepare: (html: string) => string) {
  const menu=document.createElement('div');menu.className='dt-slash-menu';menu.hidden=true;menu.setAttribute('role','listbox');menu.setAttribute('aria-label','Modelos de texto')
  menu.id='dt-slash-'+crypto.randomUUID();document.body.append(menu)
  let items: Shortcut[]=[],selected=0,revision=0,busy=false,dismissed='',lastKey='',lastSignature=''
  function query() {
    const {selection}=editor.state
    if(!selection.empty || !selection.$from.parent.isTextblock || editor.isActive('codeBlock'))return null
    const before=selection.$from.parent.textBetween(0,selection.$from.parentOffset,'\n','\ufffc')
    const match=before.match(/(?:^|\s)\/([a-z0-9_-]*)$/i)
    if(!match)return null
    return {from:selection.from-match[1].length-1,to:selection.from,term:match[1].toLowerCase()}
  }
  const key=(q: NonNullable<ReturnType<typeof query>>)=>`${q.from}:${q.to}:${q.term}`
  function close() {menu.hidden=true;editor.view.dom.removeAttribute('aria-controls');editor.view.dom.removeAttribute('aria-activedescendant');editor.view.dom.removeAttribute('aria-expanded')}
  function position() {
    const q=query();if(!q || menu.hidden)return
    const coords=editor.view.coordsAtPos(q.to),width=Math.min(340,innerWidth-24)
    menu.style.width=width+'px';menu.style.left=Math.max(12,Math.min(coords.left,innerWidth-width-12))+'px'
    menu.style.top=Math.max(12,Math.min(coords.bottom+8,innerHeight-menu.offsetHeight-12))+'px'
  }
  async function insert(item: Shortcut) {
    const q=query();if(!q || busy)return
    busy=true;menu.setAttribute('aria-busy','true')
    try {
      const html=await provider.load(item.note_id),now=query()
      // Never replace text typed or moved while the model was being fetched.
      if(menu.hidden || dismissed===key(q) || !editor.isFocused || !now || key(now)!==key(q))return close()
      const safe=prepare(html)
      close();editor.chain().focus().insertContentAt({from:q.from,to:q.to},safe).run()
    } catch {menu.replaceChildren();const error=document.createElement('p');error.setAttribute('role','alert');error.textContent='Não foi possível carregar o modelo. Seu texto foi mantido.';menu.append(error)}
    finally {busy=false;menu.removeAttribute('aria-busy')}
  }
  function render() {
    menu.replaceChildren()
    const heading=document.createElement('p');heading.textContent='Modelos · ↑ ↓ escolher · Enter inserir';menu.append(heading)
    items.forEach((item,i)=>{
      const button=document.createElement('button');button.type='button';button.id=menu.id+'-'+i;button.setAttribute('role','option');button.setAttribute('aria-selected',String(selected===i))
      const command=document.createElement('strong');command.textContent='/'+item.command
      const title=document.createElement('span');title.textContent=item.title || 'Sem título';button.append(command,title)
      button.onmousedown=e=>e.preventDefault();button.onclick=()=>void insert(item);menu.append(button)
    })
    if(!items.length){const empty=document.createElement('p');empty.textContent='Nenhum modelo encontrado.';menu.append(empty)}
    const manage=document.createElement('button');manage.type='button';manage.className='dt-slash-manage';manage.textContent='Gerenciar modelos';manage.onmousedown=e=>e.preventDefault();manage.onclick=()=>{close();provider.manage()};menu.append(manage)
    if(items[selected])editor.view.dom.setAttribute('aria-activedescendant',menu.id+'-'+selected)
    else editor.view.dom.removeAttribute('aria-activedescendant')
    position()
  }
  async function update() {
    const q=query(),seq=++revision
    if(!q || !editor.isFocused){lastKey='';lastSignature='';return close()}
    const currentKey=key(q)
    if(dismissed===currentKey)return close()
    if(dismissed && currentKey!==dismissed)dismissed=''
    if(busy)return
    try {
      const all=await provider.list();if(seq!==revision || !editor.isFocused)return
      items=all.filter(s=>s.command.includes(q.term) || s.title.toLocaleLowerCase('pt-BR').includes(q.term)).slice(0,8)
      const signature=JSON.stringify(items)
      if(currentKey===lastKey && signature===lastSignature && !menu.hidden){position();return}
      selected=0;lastKey=currentKey;lastSignature=signature;menu.hidden=false
      editor.view.dom.setAttribute('aria-controls',menu.id);editor.view.dom.setAttribute('aria-expanded','true');render()
    } catch {close()}
  }
  function keyDown(event: KeyboardEvent) {
    if(menu.hidden || event.isComposing)return false
    if(event.key==='Escape'){const q=query();dismissed=q?key(q):'';close();return true}
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){if(items.length)selected=(selected+items.length+(event.key==='ArrowDown'?1:-1))%items.length;render();return true}
    if((event.key==='Enter'||event.key==='Tab')&&items[selected]){void insert(items[selected]);return true}
    return false
  }
  const outside=(e: Event)=>{if(!menu.contains(e.target as Node)&&!editor.view.dom.contains(e.target as Node))close()}
  const blur=()=>{if(!menu.contains(document.activeElement))close()}
  const refresh=()=>void update()
  editor.on('transaction',refresh);editor.on('focus',refresh);editor.on('blur',blur)
  document.addEventListener('pointerdown',outside);document.addEventListener('scroll',position,true);window.addEventListener('resize',position)
  return {keyDown,destroy(){revision++;editor.off('transaction',refresh);editor.off('focus',refresh);editor.off('blur',blur);document.removeEventListener('pointerdown',outside);document.removeEventListener('scroll',position,true);window.removeEventListener('resize',position);menu.remove()}}
}
