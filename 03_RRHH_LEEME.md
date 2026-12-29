# NUBENTA — Módulo de Recursos Humanos

## Requisito previo
Ejecutar primero:
1. `supabase-setup.sql` (si la base todavía no fue configurada).
2. `01_multiempresa_migration.sql`.
3. `02_default_company_function.sql` (si se utiliza el selector de empresa predeterminada).
4. `03_rrhh_migration.sql`.

## Instalación
1. Abrir el proyecto correcto en Supabase.
2. Ir a SQL Editor → New query.
3. Copiar el contenido completo de `03_rrhh_migration.sql`.
4. Ejecutar y comprobar que finalice sin errores.
5. Verificar la existencia de `hr_employees`, `hr_attendance`, `hr_leave_requests` y `hr_payroll_estimates`.

## Qué incorpora
- Legajos de empleados, sector, puesto, tipo y estado laboral.
- Asistencia y novedades diarias.
- Solicitudes de vacaciones y licencias con estados de aprobación.
- Estimaciones de nómina en ARS o USD, con neto estimado y costo total estimado.
- Separación por empresa y políticas RLS basadas en membresía y rol.
- Validación para impedir que un registro de asistencia, licencia o nómina vincule un empleado de otra empresa.

## Importante
Esta migración crea la estructura de base de datos; **no agrega todavía las pantallas del frontend**. Las estimaciones de nómina no son recibos oficiales ni liquidaciones definitivas. Antes de calcular importes legales deben incorporarse y verificarse las reglas laborales, convenios colectivos, topes y normativa argentina aplicable.

La migración es aditiva: no borra tablas ni registros existentes.
