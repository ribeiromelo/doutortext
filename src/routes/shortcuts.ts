import type { Hono, MiddlewareHandler } from 'hono'
import type { AppEnv } from '../index'
import { liveNoteClause } from '../lib/dashboard-data'
import { validId } from '../lib/security'

export function registerShortcutRoutes(app: Hono<AppEnv>, auth: MiddlewareHandler<AppEnv>) {
  app.get('/api/shortcuts/sources',auth,async c=>{
    const live=await liveNoteClause(c.env.DB)
    const rows=await c.env.DB.prepare(`SELECT n.id,n.title FROM notes n WHERE n.user_id=?${live} ORDER BY n.title,n.id`).bind(c.get('user')!.id).all()
    return c.json({notes:rows.results})
  })
  app.get('/api/shortcuts',auth,async c=>{
    const live=await liveNoteClause(c.env.DB)
    const rows=await c.env.DB.prepare(`SELECT s.command,s.note_id,n.title FROM note_shortcuts s JOIN notes n ON n.id=s.note_id AND n.user_id=s.user_id WHERE s.user_id=?${live} ORDER BY s.command`).bind(c.get('user')!.id).all()
    return c.json({shortcuts:rows.results})
  })
  const save: MiddlewareHandler<AppEnv> = async c=>{
    const body=await c.req.json().catch(()=>null),user=c.get('user')!
    if(!body || typeof body.command!=='string' || !/^[a-z0-9][a-z0-9_-]{0,39}$/.test(body.command) || !validId(body.note_id))return c.json({error:'Use um atalho sem barra, com até 40 letras minúsculas, números, _ ou -.'},400)
    const live=await liveNoteClause(c.env.DB)
    const note=await c.env.DB.prepare(`SELECT n.id FROM notes n WHERE n.id=? AND n.user_id=?${live}`).bind(body.note_id,user.id).first()
    if(!note)return c.json({error:'Nota não encontrada.'},404)
    const existing=await c.env.DB.prepare('SELECT command FROM note_shortcuts WHERE user_id=? AND command=?').bind(user.id,body.command).first()
    const count=await c.env.DB.prepare('SELECT COUNT(*) AS total FROM note_shortcuts WHERE user_id=?').bind(user.id).first<{total:number}>()
    if(c.req.method==='PUT') {
      const old=c.req.param('command')!
      const result=await c.env.DB.prepare('UPDATE OR IGNORE note_shortcuts SET command=?,note_id=? WHERE user_id=? AND command=?').bind(body.command,body.note_id,user.id,old).run()
      if(!result.meta.changes)return c.json({error:'Atalho removido ou comando já utilizado. Atualize a lista.'},409)
      return c.json({success:true})
    }
    if(!existing && count!.total>=50)return c.json({error:'O limite é de 50 modelos. Remova um atalho antes de adicionar outro.'},400)
    await c.env.DB.prepare('INSERT INTO note_shortcuts(user_id,command,note_id) VALUES(?,?,?) ON CONFLICT(user_id,command) DO UPDATE SET note_id=excluded.note_id').bind(user.id,body.command,body.note_id).run()
    return c.json({success:true})
  }
  app.post('/api/shortcuts',auth,save)
  app.put('/api/shortcuts/:command',auth,save)
  app.delete('/api/shortcuts/:command',auth,async c=>{
    await c.env.DB.prepare('DELETE FROM note_shortcuts WHERE user_id=? AND command=?').bind(c.get('user')!.id,c.req.param('command')).run()
    return c.json({success:true})
  })
}
