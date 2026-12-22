import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { emptyLibrary, parseLibrary, type Library } from '../src/shared/models';

export class LocalStorage {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private readonly directory: string) {}
  async flush(): Promise<void> { await this.queue; }
  async load(): Promise<Library> {
    await this.queue;
    return this.read();
  }
  private async read(): Promise<Library> {
    try { return parseLibrary(JSON.parse(await readFile(join(this.directory, 'library.json'), 'utf8'))); }
    catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return emptyLibrary();
      throw new Error('无法读取本地资料库，文件可能已损坏。你的数据未被覆盖。', { cause: error });
    }
  }
  update<T>(change: (library: Library) => T): Promise<T> {
    const operation = this.queue.then(async () => {
      const library = await this.read();
      const result = change(library);
      const validated = parseLibrary(library);
      await mkdir(this.directory, { recursive: true });
      const file = join(this.directory, 'library.json');
      await writeFile(`${file}.tmp`, JSON.stringify(validated, null, 2), 'utf8');
      await rename(`${file}.tmp`, file);
      return result;
    });
    // Keep later requests usable after a failure; callers still receive the rejection.
    this.queue = operation.then(() => undefined, () => undefined);
    return operation;
  }
}
