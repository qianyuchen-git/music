import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LocalStorage } from './storage';
import { blankSequence, emptyLibrary } from '../src/shared/models';

const directories: string[] = [];
async function temporary() { const dir = await mkdtemp(join(tmpdir(), 'eml-unit-')); directories.push(dir); return dir; }
afterEach(async () => { for (const dir of directories.splice(0)) await rm(dir, { recursive: true, force: true }); });
describe('atomic local library', () => {
  it('starts empty and preserves concurrent edits across a new instance', async () => {
    const directory = await temporary(); const storage = new LocalStorage(directory);
    expect(await storage.load()).toEqual(emptyLibrary());
    await Promise.all([
      storage.update(library => { library.progress.completed = [1]; }),
      storage.update(library => { library.settings.masterVolume = -15; }),
      storage.update(library => { const draft = blankSequence(); draft.bass.steps[0] = 'C2'; library.draft = draft; }),
    ]);
    const loaded = await new LocalStorage(directory).load();
    expect(loaded.progress.completed).toEqual([1]); expect(loaded.settings.masterVolume).toBe(-15); expect(loaded.draft?.bass.steps[0]).toBe('C2');
  });
  it('does not overwrite a corrupt existing library', async () => {
    const directory = await temporary(); await writeFile(join(directory, 'library.json'), '{damaged');
    const storage = new LocalStorage(directory);
    await expect(storage.load()).rejects.toThrow('损坏');
    await expect(storage.update(library => { library.settings.masterVolume = -10; })).rejects.toThrow();
    expect(await readFile(join(directory, 'library.json'), 'utf8')).toBe('{damaged');
  });
  it('propagates validation failures and lets the next request succeed', async () => {
    const storage = new LocalStorage(await temporary());
    await expect(storage.update(library => { library.settings.masterVolume = 5; })).rejects.toThrow();
    await storage.update(library => { library.settings.masterVolume = -12; });
    expect((await storage.load()).settings.masterVolume).toBe(-12);
  });
  it('flushes queued writes before normal window closure', async () => {
    const directory = await temporary(); const storage = new LocalStorage(directory);
    const write = storage.update(library => { library.draft = blankSequence(); library.draft.bass.steps[15] = 'Bb2'; });
    await storage.flush();
    expect(JSON.parse(await readFile(join(directory, 'library.json'), 'utf8')).draft.bass.steps[15]).toBe('Bb2');
    await write;
  });
});
