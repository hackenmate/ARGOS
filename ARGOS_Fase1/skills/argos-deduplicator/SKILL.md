---
name: argos-deduplicator
description: Auditar integridad y detectar duplicados exactos.
---
Ejecuta verificar.py en la raíz. Ante un hash distinto detén el proceso y aísla el archivo sin borrar la fuente. Contrasta ID, SHA y ruta con medios de argos.db. Registra por separado similitud visual, que queda fuera de esta fase.
