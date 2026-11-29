// ==========================================
// 💾 原子的 JSON ストアの共通基盤
// ==========================================
// 単一プロセス向けの永続化。書き込みは一時ファイルへ書いてから
// rename するため、読み取り側は常に完全なファイルだけを見る。
// 書き込み同士は直列化し、読み取りは直列化しない（遅い書き込みに
// 照会が巻き込まれないようにするため）。

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export function createJsonStore<T>(filePath: string, fallback: () => T) {
  let queue = Promise.resolve();

  async function read(): Promise<T> {
    try {
      return JSON.parse(await readFile(filePath, "utf8")) as T;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return fallback();
      throw error;
    }
  }

  async function write(data: T) {
    await mkdir(path.dirname(filePath), { recursive: true });
    const temporary = `${filePath}.${process.pid}.tmp`;
    await writeFile(temporary, JSON.stringify(data, null, 2), "utf8");
    await rename(temporary, filePath);
  }

  function serialized<R>(operation: () => Promise<R>): Promise<R> {
    const next = queue.then(operation, operation);
    queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  return { read, write, serialized };
}
