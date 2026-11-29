import type { Shortcut, ShortcutProvider } from './slash-menu'

export function createShortcuts(options: {manage: () => void}): ShortcutProvider {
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

  return {list,manage:options.manage,load:async id=>(await request('/notes/'+id)).note.content || ''}
}
