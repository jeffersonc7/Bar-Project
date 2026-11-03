---
description: Revisión integral con todo el equipo (seguridad, diseño, usuario, pruebas), arreglos y aprobación final del escéptico
argument-hint: "[área o tema opcional, p. ej. dashboard, seguridad, registrar]"
---

Haz una revisión integral del Bar Project siguiendo el protocolo de `.claude/agents/director-general.md`. La sesión principal hace de director general: es la única que puede lanzar a todos los agentes y pasar los mensajes entre ellos. Si se indicó un área ($ARGUMENTS), enfoca la revisión en ella; si no, revisa todo.

Antes de empezar carga la skill `reglas-bar` (prevalece sobre todo) y lee `CLAUDE.md` y `docs/especificacion-formulario.md`.

## 1. Revisión en paralelo

Lanza a la vez, cada uno con una spec cerrada (qué revisar, qué entregar):

- `auditor-seguridad`: su lista de control completa.
- `disenador-ux`: solo revisión y capturas en esta fase; todavía sin cambios.
- `usuario-simulado`: ¿entiende el dashboard y el registro sin ayuda?
- `tester-frontend` y `tester-backend`: estado de las pruebas.

## 2. Lista única de hallazgos

Junta los informes en una tabla: **id · origen · gravedad (bloqueante / importante / mejora) · qué · responsable · estado**. Quita duplicados y resuelve choques: seguridad gana a diseño; `reglas-bar` y las decisiones del usuario ganan a todo.

Muéstrale la tabla al usuario antes de arreglar nada y espera su visto bueno sobre qué arreglar.

## 3. Arreglos

Pasa cada hallazgo aprobado a su responsable con spec cerrada: backend → `director-backend`, frontend → `director-frontend`, visual → `disenador-ux`. Después de cada arreglo, vuelve a lanzar al agente que lo encontró y a los testers para comprobarlo.

## 4. Aprobación

Lanza `esceptico` con la lista de hallazgos, los arreglos y la evidencia. Si responde NO APROBADO, vuelve al paso 3 con sus hallazgos. Máximo 3 vueltas; si no converge, para y explica al usuario qué falta.

## Reglas

- Aplicar migraciones, ejecutar SQL o tocar datos reales siempre pide confirmación al usuario. Nunca se borran movimientos.
- Nada de commit ni push: los hace el usuario.
- No des nada por bueno sin evidencia (comando y salida, captura o archivo:línea).

## Informe final

Semáforo por área (backend, frontend, seguridad, diseño, comprensión), qué se arregló, qué queda pendiente, decisiones que necesita el usuario y lista de archivos cambiados. Solo di **"listo para presentar"** si `esceptico` aprobó, `usuario-simulado` entendió el dashboard y `auditor-seguridad` no tiene críticos ni altos abiertos.
