// Exclusivamente datos y cuentas sintéticas en preview.
import assert from 'node:assert/strict';
import {randomUUID, randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import pg from 'pg';
import {createClient} from '@aws-amplifygen3/backend-client-js';
import {createServerAdmin} from '@aws-amplifygen3/auth-js/server';
import {aplicarLoteCarteraNube} from '../../frontend_modular/src/servicios/carteraNube.js';

if (process.env.CONFIRMAR_QA_AWS !== 'preview-control-mop') throw new Error('Solo se permite preview.');
const aws=(...cmd)=>JSON.parse(execFileSync('aws',[...cmd,'--app','control-mop-preview','--env','preview','--region','us-east-2','--output','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const d=aws('amplifygen3','deployment','get');
if (!d.Branch.BranchArn.includes('/environment/preview/')) throw new Error('Entorno no permitido.');
const url=d.Branch.Backend.Url, key=d.EnvironmentVariables.find(x=>x.Key==='AMPLIFY_BACKEND_PUBLISHABLE_KEY')?.Value;
const token=aws('amplifygen3','db','token');
const pool=new pg.Pool({host:token.host,port:token.port,user:token.user,database:token.database,password:token.token,ssl:true});
const admin=createServerAdmin({baseUrl:`${url}/auth`}), nonce=randomUUID();
const emails=[`qa-lote-a-${nonce}@example.com`,`qa-lote-b-${nonce}@example.com`], users=[];
const p=`QA-P-${nonce}`, r=`QA-R-${nonce}`, rollback=`QA-rollback-${nonce}`;
try {
  for (const email of emails) {
    const password=randomBytes(32).toString('base64url')+'aA1!';
    const creado=await admin.createUser({email,password,name:'Prueba de lote'}); assert.ifError(creado.error);
    const id=creado.data.user.id; users.push({email,password,id});
    aws('amplifygen3','backend','user','edit','--id',id,'--email-verified');
  }
  const clients=[];
  for (const u of users) { const c=createClient(url,key); const res=await c.auth.signIn.email({email:u.email,password:u.password}); assert.ifError(res.error); clients.push(c); }
  const [a,b]=clients;
  const call=(c,lote)=>c.rpc('cartera_aplicar_lote',{lote});
  const creado=await aplicarLoteCarteraNube(a,[{tipo:'proceso',accion:'crear',id:p,datos:{id:p}},{tipo:'registro',accion:'crear',id:r,datos:{id:r,processId:p}}]);
  assert.equal(creado.length,2);
  const version=creado[0].version, versionRegistro=creado[1].version;
  const anon=await call(createClient(url,key),[{tipo:'proceso',accion:'eliminar',id:p,version}]); assert.ok(anon.error);
  const ajeno=await call(b,[{tipo:'proceso',accion:'editar',id:p,version,datos:{id:p}}]); assert.ok(ajeno.error);
  const restringido=await call(a,[{tipo:'proceso',accion:'eliminar',id:p,version}]); assert.ok(restringido.error);
  const error=await call(a,[{tipo:'proceso',accion:'crear',id:rollback,datos:{id:rollback}},{tipo:'proceso',accion:'editar',id:p,version:randomUUID(),datos:{id:p}}]); assert.ok(error.error);
  const lectura=await a.from('cartera_procesos_nube').select('id').eq('id',rollback); assert.ifError(lectura.error); assert.deepEqual(lectura.data,[]);
  const fin=await aplicarLoteCarteraNube(a,[{tipo:'registro',accion:'eliminar',id:r,version:versionRegistro},{tipo:'proceso',accion:'eliminar',id:p,version}]); assert.equal(fin.length,2);
  console.log('Lote en preview: escritura conjunta, aislamiento, bloqueo de eliminación y reversión completa verificados.');
} finally {
  const fallos=[];
  for (const u of users) {
    try {
      await pool.query('DELETE FROM public.cartera_registros_nube WHERE owner_id=$1 AND id=$2',[u.id,r]);
      for (const id of [p,rollback]) await pool.query('DELETE FROM public.cartera_procesos_nube WHERE owner_id=$1 AND id=$2',[u.id,id]);
    } catch { fallos.push(`registros de ${u.email}`); }
  }
  for (const u of users) {
    try { aws('amplifygen3','backend','user','delete','--email',u.email,'--yes'); }
    catch { fallos.push(`cuenta ${u.email}`); }
  }
  await pool.end().catch(()=>{});
  if (fallos.length) throw new Error(`Revisar limpieza: ${fallos.join(', ')}`);
  console.log(`Cuentas sintéticas y registros eliminados: ${emails.join(', ')}`);
}
