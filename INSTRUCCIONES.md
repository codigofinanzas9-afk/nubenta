# NUBENTA — Paso 1: base multiempresa

Este paquete agrega la estructura inicial de empresas, membresías, roles y almacenamiento compartido por empresa en Supabase.

## Antes de ejecutar

- Ejecutar solamente en el proyecto Supabase de desarrollo de NUBENTA.
- No compartir contraseñas, `service_role` ni claves secretas.
- La migración es aditiva: no elimina tablas ni filas actuales.
- Conserva `profiles` y `workspace_data` existentes.
- Los datos antiguos de `workspace_data` NO pasan automáticamente a la nueva tabla compartida; la aplicación debe mapearlos con cuidado.

## Cómo ejecutarlo

1. Abrir Supabase Dashboard y seleccionar el proyecto NUBENTA.
2. Abrir SQL Editor → New query.
3. Abrir `01_multiempresa_migration.sql` con un editor de texto.
4. Copiar todo el contenido y pegarlo en SQL Editor.
5. Pulsar Run.
6. Comprobar que termina sin errores.

## Qué agrega

- `companies`: empresas y datos básicos.
- `company_members`: usuarios, roles y estado por empresa.
- `profiles.default_company_id`: empresa principal de cada usuario.
- `company_workspace_data`: almacenamiento compartido y aislado por empresa.
- Función segura `nubenta_add_existing_member`: permite al propietario/administrador agregar a una persona que ya tenga cuenta y asignar un rol.
- Funciones de autorización y políticas RLS.
- Creación automática de una empresa inicial para nuevos perfiles.

Roles previstos: `owner`, `admin`, `accountant`, `operator`, `viewer`.

## Qué NO hace todavía

- No modifica el frontend ni cambia automáticamente sus guardados actuales a `company_workspace_data`.
- No envía invitaciones por email a usuarios que todavía no tengan cuenta; por ahora permite agregar usuarios ya registrados mediante una función segura.
- No migra datos antiguos entre usuarios o empresas.
- No declara terminado el multiempresa hasta probar aislamiento con al menos dos cuentas distintas.

## Después de ejecutar

Enviar el mensaje de éxito o el error exacto. Luego se actualiza la aplicación para:
- cargar la lista de empresas del usuario;
- permitir crear y seleccionar empresa activa;
- guardar cada módulo bajo el `company_id` activo;
- aplicar permisos por rol;
- verificar aislamiento entre dos usuarios y dos empresas.
