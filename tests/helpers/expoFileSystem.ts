import {mkdirSync} from 'node:fs';
import {copyFile, stat, unlink} from 'node:fs/promises';
import {sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {copyFile as copyPhotoFile, createDirectory, Paths} from '../../src/test-support/photoFileSystem';

export {copyPhotoFile, Paths};
export {Directory, File} from '../../src/test-support/photoFileSystem';

export const getInfoAsync = jest.fn<Promise<{exists: boolean; isDirectory?: boolean}>, [string]>();
export const deleteAsync = jest.fn<Promise<void>, [string, {idempotent?: boolean}?]>();

export function resetPhotoFileSystem(documentDirectory: string): void {
  Paths.document.uri = pathToFileURL(`${documentDirectory}${sep}`).href;
  createDirectory.mockReset().mockImplementation((uri, options) => {
    mkdirSync(fileURLToPath(uri), {recursive: options.idempotent});
  });
  copyPhotoFile.mockReset().mockImplementation((from, to) => copyFile(fileURLToPath(from), fileURLToPath(to)));
  getInfoAsync.mockReset().mockImplementation(async uri => {
    try {
      const info = await stat(fileURLToPath(uri));
      return {exists: true, isDirectory: info.isDirectory()};
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
      return {exists: false};
    }
  });
  deleteAsync.mockReset().mockImplementation(async (uri, options) => {
    try {
      await unlink(fileURLToPath(uri));
    } catch (error) {
      if (!options?.idempotent || (error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  });
}
