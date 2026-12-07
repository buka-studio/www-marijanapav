// each `#include "name"` line of a shader gives way to the piece of that name
export function glsl(source: string, pieces: Record<string, string>): string {
  return source.replace(/^#include "(.+)"$/gm, (_line, name: string) => {
    const piece = pieces[name];
    if (piece === undefined) throw new Error(`glsl: nothing to include as "${name}".`);

    return glsl(piece, pieces).trimEnd();
  });
}
