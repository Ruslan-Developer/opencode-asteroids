---
description: Crea un git worktree en .worktrees/<nombre> a partir del argumento recibido.
agent: build
---

Analiza este argumento: "$ARGUMENTS"

Tu única tarea es crear un worktree de git:

1. Deriva del argumento un nombre válido de worktree:
   - Todo en minúsculas, sin acentos ni caracteres especiales.
   - Espacios y separadores convertidos en guiones (kebab-case).
   - Máximo ~40 caracteres.
   - Ejemplos: "Arreglar el bug del login" → arreglar-bug-login · "RefactorAudio" → refactor-audio
2. Ejecuta exactamente este comando en el directorio actual (NO cambies de directorio):

   git worktree add .worktrees/<nombre-derivado>

3. No hagas nada más: no hagas checkout, no edits, no muevas archivos, no ejecutes ningún otro comando.

Si el comando devuelve un error (p. ej. la rama o la ruta ya existe), muestra el error literal y termina, sin intentar alternativas ni forzar con --force.
