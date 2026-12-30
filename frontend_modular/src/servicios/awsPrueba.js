import {createClient} from '@aws-amplifygen3/backend-client-js';

let cliente;
export function backendPrueba() {
  const url = import.meta.env.AMPLIFY_BACKEND_URL;
  const clave = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!url || !clave) throw new Error('El entorno de prueba no tiene configurada la conexión a AWS.');
  if (!cliente) cliente = createClient(url, clave);
  return cliente;
}
