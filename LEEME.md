# NUBENTA — Web comercial + ERP existente

Este paquete separa la web pública del acceso privado al ERP, sin eliminar ni reescribir los archivos existentes de autenticación y Supabase.

## Contenido
- `index.html`: nueva página pública con menús desplegables Soluciones, Industrias, Recursos y Nosotros. Cada opción abre una página de información dentro del sitio.
- `app.html`: copia de la aplicación ERP existente que estaba en `index.html`. Conserva el formulario de autenticación, los módulos, el selector multiempresa y las referencias a `supabase-config.js` y `auth-gate.js`.

## Publicación incremental
1. Descargá y descomprimí este ZIP.
2. En el repositorio GitHub existente, subí el nuevo `index.html` para reemplazar el anterior y agregá `app.html`.
3. No borres ni reemplaces `auth-gate.js`, `supabase-config.js`, los archivos SQL ni otras carpetas existentes.
4. Confirmá los cambios en la rama `main`.
5. Esperá que Cloudflare marque el despliegue como Ready.
6. Abrí la raíz del sitio para ver la web pública. El botón Ingresar / Probar gratis lleva a `/app.html`.

## Importante
- El ERP privado necesita que `auth-gate.js` y `supabase-config.js` permanezcan en la raíz, junto a `app.html`.
- La clave Publishable de Supabase puede estar en el navegador; nunca subas `service_role`, Secret keys ni contraseñas.
- Los precios mostrados son los precios de lanzamiento propuestos por el proyecto, pero el checkout real requiere integración de servidor y validación de pagos.
- La web diferencia las categorías de sectores de clientes reales; no presenta logotipos ni testimonios inventados.
- Las páginas informativas describen el alcance previsto; las funciones que aún no estén implementadas deben seguir identificadas como pendientes dentro del producto.
