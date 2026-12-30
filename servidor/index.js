// Entrada del servidor en Supabase (Edge Function "rachas"). equipos.js lo crea herramientas/servidor.js al subirlo.
import { prepararEquipo } from '../js/datos/equipos.js';
import { crearServidor } from './atender.js';
import { crearBd } from './base-datos.js';
import { EQUIPOS } from './equipos.js';

const clave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
Deno.serve(crearServidor({ bd: crearBd({ url: Deno.env.get('SUPABASE_URL'), clave }), equipos: EQUIPOS.map((e) => prepararEquipo(e)), sal: clave }));
