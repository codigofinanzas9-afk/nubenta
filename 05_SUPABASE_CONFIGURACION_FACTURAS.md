# NUBENTA · Puesta en marcha de autenticación y facturas en Supabase

Este documento describe la preparación del backend multiempresa y la bandeja normalizada de facturas recibidas.

**No ejecutar directamente en producción sin probar primero en un proyecto de desarrollo.** Las migraciones son aditivas, pero deben verificarse con el esquema real del proyecto.

## 1. Orden de las migraciones

En el proyecto Supabase correcto, abrí **SQL Editor** y ejecutá los archivos en este orden:

1. \`supabase-setup.sql\` — perfiles, autenticación, prueba de 15 días y almacenamiento personal inicial.
2. \`01_multiempresa_migration.sql\` — empresas, miembros, roles, políticas RLS y datos compartidos por empresa.
3. \`02_default_company_function.sql\` — función para elegir la empresa activa.
4. `03_database_security_hardening.sql` — permisos por rol y control de prueba/suscripción.
5. `04_facturas_recibidas_migration.sql` — CUIT receptor, rubro, bandeja de facturas, políticas de acceso y bucket privado para adjuntos.
6. `05_private_authorization_helpers.sql` — helpers de autorización en esquema interno no expuesto.

Ejecutá cada archivo completo y revisá el resultado antes de pasar al siguiente. No uses la clave \`service_role\` en el navegador.

## 2. Autenticación y acceso

La aplicación ahora utiliza \`auth-gate.js\` para inicializar Supabase y gestionar:

- Alta con nombre, empresa, correo y contraseña.
- Inicio de sesión por correo y contraseña.
- Acceso con Google OAuth.
- Recuperación de contraseña.
- Restauración de sesión.
- Selección de empresa activa y lectura del rol.
- Acceso de solo consulta cuando la prueba de 15 días terminó y no existe una suscripción activa.
- Las políticas RLS también validan el estado de prueba/suscripción en el servidor mediante `nubenta_user_can_write()`, `nubenta_company_can_write()` y `nubenta_company_admin_can_write()`. El bloqueo no depende únicamente de la interfaz.

En **Authentication → URL Configuration**:

- Definí **Site URL** con la URL pública real cuando el dominio esté publicado y comprobado. No cargues como productiva una dirección que todavía no esté validada.
- En **Redirect URLs**, permití la ruta exacta de la aplicación: `https://nubenta.com.ar/app.html`, únicamente cuando el dominio esté operativo. Sumá la URL exacta del entorno de desarrollo que uses.
- La aplicación limpia los parámetros temporales de la URL y vuelve a `/app.html` después de confirmación, OAuth o recuperación. No agregues comodines amplios en producción.

En **Authentication → Providers**, habilitá Email. Para Google, el proceso es:

1. En Google Cloud Console, configurá la pantalla de consentimiento y creá un **OAuth Client ID** de tipo **Web application**.
2. En **Authorized JavaScript origins**, agregá el origen donde realmente esté publicada la aplicación (por ejemplo, `https://nubenta.com.ar` una vez validado) y el origen local de desarrollo si lo necesitás.
3. En **Authorized redirect URIs**, copiá literalmente la URL de callback que aparece en la pantalla **Google provider** de Supabase. Esta dirección pertenece a Supabase; no es `/app.html`.
4. Guardá el **Client ID** y el **Client Secret** de Google y cargalos en **Supabase → Authentication → Providers → Google**. No los pegues en `app.html`, `auth-gate.js` ni `supabase-config.js`.

El código de NUBENTA ya está preparado para PKCE y para recibir el evento `PASSWORD_RECOVERY`; al volver del enlace, muestra un formulario para establecer y confirmar la contraseña. La activación real de Google sigue pendiente hasta completar las credenciales y probar el circuito en el navegador.

## 3. Protección de contraseñas pendiente

El análisis de seguridad de Supabase ya no detecta funciones privilegiadas expuestas en el esquema público. Queda un aviso: **Leaked Password Protection** está desactivado.

Para activarlo, abrí **Authentication → Settings / Password Security** en el proyecto y habilitá la opción de protección contra contraseñas filtradas. Supabase informa que esta función requiere el plan Pro o superior. Si el proyecto no tiene ese plan, mantené políticas de contraseñas robustas y no presentes esta protección como habilitada.

## 4. Configuración pública

\`supabase-config.js\` debe contener:

- URL del proyecto Supabase.
- Clave pública publishable/anon.

La clave pública es visible para el navegador y está protegida por las políticas RLS. Nunca pegues en este archivo la clave \`service_role\`, una Secret key ni la contraseña de PostgreSQL.

## 5. Cómo se guarda una factura

La aplicación toma el CUIT receptor de la empresa activa. La inserción se realiza en \`public.supplier_invoices\` y queda protegida por políticas RLS que controlan:

- Membresía y rol del usuario en la empresa.
- Coincidencia entre el CUIT receptor del comprobante y el CUIT de la empresa activa.
- CUIT válido del emisor y del receptor.
- Identificador único por empresa y comprobante para evitar duplicados.
- Estado inicial pendiente de revisión.
- Clasificación administrativa según el rubro de la empresa.

La importación de Excel consulta los comprobantes ya existentes en la base antes de insertar el lote. Las actualizaciones de categoría y estado también se reflejan en la tabla normalizada.

Los importes en ARS y USD se muestran por separado. La categoría de gestión no crea un asiento contable ni determina por sí sola el tratamiento fiscal.

## 6. Verificación posterior

Después de ejecutar las migraciones, verificá el esquema y los registros:

\`\`\`sql
select id, name, tax_id, business_sector
from public.companies
order by created_at desc;

select company_id, user_id, role, status
from public.company_members
order by created_at desc;

select company_id, receiver_cuit, issuer_cuit, issuer_name,
       invoice_type, point_of_sale, invoice_number,
       issued_at, currency_code, total_amount, status
from public.supplier_invoices
order by received_at desc;
\`\`\`

## 7. Prueba funcional recomendada

1. Crear una cuenta de prueba con un correo controlado.
2. Confirmar el correo si Supabase tiene activada la confirmación.
3. Ingresar y comprobar que se haya creado una empresa propia.
4. Configurar el CUIT de esa empresa y verificarlo.
5. Seleccionar un rubro.
6. Registrar una factura de prueba con datos válidos.
7. Comprobar que aparezca en \`supplier_invoices\`, asociada al \`company_id\` y al CUIT receptor correctos.
8. Cambiar su categoría y estado; comprobar que los cambios persistan.
9. Intentar registrar el mismo comprobante nuevamente y verificar que se detecte el duplicado.
10. Ingresar con otro usuario y comprobar que no pueda leer las facturas de la primera empresa.

## 8. Funciones que siguen pendientes

La recepción automática desde ARCA, la lectura OCR de PDF, la conexión automática de correo y la generación de asientos contables continúan deshabilitadas hasta que exista una implementación específica y pruebas de homologación. La pantalla no debe mostrar esas integraciones como activas antes de validarlas.
