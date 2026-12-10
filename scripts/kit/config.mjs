// Lee kit.config.json desde la raíz del repositorio. Lo usan los ganchos de .claude/hooks/ y los scripts de scripts/kit/.
// Sin dependencias: solo Node.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

export function raizDelRepositorio() {
  if (process.env.CLAUDE_PROJECT_DIR) return process.env.CLAUDE_PROJECT_DIR;
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  } catch {
    return process.cwd();
  }
}

export function leerConfig(raiz = raizDelRepositorio()) {
  const ruta = join(raiz, 'kit.config.json');
  if (!existsSync(ruta)) return null;
  try {
    return JSON.parse(readFileSync(ruta, 'utf8'));
  } catch (error) {
    throw new Error(`kit.config.json no es JSON válido: ${error.message}`);
  }
}
