// Consulta al backend con el token del usuario. La API verifica el token y RLS
// limita la lectura al perfil propio. No interpretar ni confiar en claims locales.
export function crearVerificadorIdentidad({backendUrl,clavePublicable,fetchSeguro=fetch}) {
  const destino=new URL(backendUrl);
  if(destino.protocol!=='https:' || destino.username || destino.password || destino.search || destino.hash || destino.pathname!=='/')
    throw new TypeError('El origen del backend debe ser HTTPS y no contener credenciales ni rutas.');
  if(typeof clavePublicable!=='string' || !clavePublicable.trim() || typeof fetchSeguro!=='function')
    throw new TypeError('Falta la configuración del backend.');
  const endpoint=new URL('/rest/perfiles_cuenta?select=user_id,perfil',destino);
  return async function verificarIdentidad(token) {
    if(typeof token!=='string' || !token || /\s/.test(token)) return null;
    const respuesta=await fetchSeguro(endpoint,{
      method:'GET',headers:{apikey:clavePublicable,Authorization:`Bearer ${token}`},
      redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),
    });
    if(respuesta.status===401 || respuesta.status===403) return null;
    if(!respuesta.ok) throw new Error('No fue posible verificar la identidad.');
    const filas=await respuesta.json();
    if(!Array.isArray(filas) || filas.length!==1 || typeof filas[0]?.user_id!=='string' || !filas[0].user_id.trim()) return null;
    // El perfil se consulta de nuevo en la transacción que registra la solicitud.
    return {id:filas[0].user_id};
  };
}
