# NUBENTA — Demo + conexión preparada para cuentas reales

Esta carpeta contiene una demostración de interfaz de NUBENTA y una integración preparada para activar registro e inicio de sesión con Supabase.

## 1. Abrir la demo sin configurar servicios

1. Descomprimí `nubenta-publicacion-gratis.zip`.
2. Abrí `index.html` en Chrome, Edge o Firefox.
3. Usá la barra superior para desplegar Panel, Contabilidad, Finanzas, Gestión, Impuestos, RR. HH. y Planes.

Mientras `supabase-config.js` tenga los valores de ejemplo, la página abre en modo demostración. El registro y el contador de 15 días de esa modalidad no son autenticación real.

## 2. Activar registro real y prueba de 15 días

La aplicación usa Supabase Auth y PostgreSQL. Supabase tiene un plan gratuito útil para pruebas, con límites; los proyectos gratuitos pueden pausarse tras una semana de poca actividad y no incluyen copias de seguridad automáticas descargables. Consultá los límites actuales antes de invitar clientes a usar datos reales.

### Paso A — Crear proyecto Supabase

1. Entrá en https://supabase.com/dashboard/sign-up y creá una cuenta.
2. Creá un proyecto nuevo llamado `NUBENTA` y elegí la región disponible más cercana a Argentina.
3. Guardá la contraseña de base de datos en un gestor seguro. No la compartas por chat.

### Paso B — Crear las tablas y reglas de seguridad

1. En el panel del proyecto, abrí `SQL Editor`.
2. Creá una consulta nueva.
3. Abrí el archivo `supabase-setup.sql`, copiá todo su contenido y pegalo en el editor.
4. Ejecutá la consulta.

El SQL crea:
- `profiles`: perfil de usuario y fechas de la prueba.
- `workspace_data`: almacenamiento de datos por usuario.
- Un trigger que inicia la prueba de 15 días al crear la cuenta.
- Políticas Row Level Security para que cada usuario solo lea y modifique su propia información de trabajo.

### Paso C — Conectar la página

1. En Supabase, abrí `Project Settings` → `API` (o `API Keys`, según la interfaz).
2. Copiá el `Project URL`.
3. Copiá la clave pública `publishable` o `anon` del proyecto.
4. Abrí `supabase-config.js` con un editor de texto.
5. Reemplazá `PEGAR_SUPABASE_PROJECT_URL` y `PEGAR_SUPABASE_PUBLISHABLE_O_ANON_KEY` por los valores copiados.
6. Guardá el archivo y volvé a publicar toda la carpeta en Netlify Drop o el hosting que elijas.

La clave pública puede estar en el navegador únicamente porque las tablas tienen RLS. **Nunca pongas `service_role`, una secret key ni la contraseña de base de datos en `supabase-config.js` o en archivos públicos.**

### Paso D — Ajustar autenticación por correo

En Supabase, abrí `Authentication` → `URL Configuration`.
- Configurá `Site URL` con la URL pública de NUBENTA.
- Agregá esa misma URL a `Redirect URLs`.
- Dejá habilitada la confirmación de correo para las pruebas con usuarios externos.

Al registrarse, la persona recibe un correo de confirmación. Al confirmarlo, puede iniciar sesión. El trigger de base de datos fija el comienzo y fin de la prueba del lado del servidor, no desde el reloj del navegador.

### Paso E — Habilitar Google (opcional)

El botón Google requiere configurar el proveedor Google en `Authentication` → `Sign In / Providers` y completar el Client ID y Client Secret obtenidos en Google Cloud. También hay que registrar la URL de callback que Supabase muestra en la configuración del proveedor. No alcanza con activar el botón en la página.

## 3. Qué hace esta integración

- Si Supabase está configurado, la aplicación muestra el acceso antes de abrir los módulos.
- Permite crear cuentas con correo y contraseña, iniciar sesión y recuperar contraseña.
- Incluye el flujo de acceso con Google, una vez configurado el proveedor.
- La prueba de 15 días queda fechada en `profiles` en el servidor.
- Los datos funcionales guardados por la aplicación se sincronizan a `workspace_data` con aislamiento por usuario y RLS.
- Cuando vence la prueba y no existe una suscripción activa, la interfaz pasa a modo de consulta y evita guardar nuevas operaciones.

## 4. Límites que todavía no están resueltos

- El checkout de Mercado Pago y los webhooks no están conectados; los planes todavía no activan suscripciones pagas automáticamente.
- No hay todavía un panel administrativo de clientes, facturación, soporte ni gestión de permisos multiusuario por empresa.
- La sincronización inicial guarda el espacio de trabajo por usuario; todavía falta completar un modelo multiempresa con roles y membresías compartidas.
- La demo no debe usarse para presentar declaraciones juradas, liquidar sueldos definitivos ni almacenar información confidencial real.
- Antes de producción hacen falta pruebas de seguridad, privacidad, backups, recuperación de cuenta, aislamiento por empresa y validación profesional de cálculos fiscales y laborales.

## 5. Importante sobre el plan gratuito

El plan gratuito de Supabase sirve para desarrollo y pruebas. Incluye cuotas y limitaciones, puede pausarse por inactividad y no debe tratarse como infraestructura garantizada para un servicio comercial con información contable confidencial. Revisá https://supabase.com/pricing y las condiciones del proyecto antes de invitar clientes reales.

## 6. Seguridad

- No compartas contraseñas, tokens privados ni claves secretas en chats.
- Nunca publiques `service_role` o secret keys.
- Configurá y probá RLS antes de almacenar información de clientes.
- No cargues datos reales de bancos, CUIL, sueldos o documentación hasta completar una auditoría de seguridad y respaldos.

## Configuración aplicada al proyecto compartido

Se incorporaron en `supabase-config.js` el Project URL y la Publishable key que compartió el propietario del proyecto Supabase. No se incorporó ninguna clave secreta.

**Importante sobre la pantalla de conexión de Supabase:** esta versión de NUBENTA es una aplicación HTML + JavaScript que carga `supabase-js` desde CDN. No está creada con Next.js. Por eso no hay que ejecutar `npm install @supabase/ssr` ni crear `page.tsx`, `utils/supabase/server.ts` o middleware de Next.js para esta versión. La configuración adecuada está en `supabase-config.js`.

### Próximos pasos después de descargar esta versión

1. Descomprimir el ZIP.
2. Publicar la carpeta completa `nubenta-publicacion-gratis` en Netlify Drop (o volver a desplegarla si ya existe un sitio).
3. En Supabase → Authentication → URL Configuration, establecer `Site URL` con la URL pública de Netlify y agregarla a `Redirect URLs`.
4. Confirmar que Email provider esté habilitado en Authentication → Sign In / Providers.
5. Probar el registro con una dirección de correo propia y verificar el mensaje de confirmación.

El proveedor Google requiere configuración adicional en Google Cloud y Supabase. El cobro con Mercado Pago todavía requiere un backend, credenciales privadas y webhooks; no está activado en este ZIP.
