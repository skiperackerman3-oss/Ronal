/**
 * Puerto de sistema de archivos usado por CapacitorFilesystemAdapter.
 * Permite inyectar un backend en memoria en las pruebas de Node.
 */

export interface StorageFilesystem {
  readFile(path: string): Promise<string | null>;
  writeFile(path: string, data: string): Promise<void>;
  deleteFile(path: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  mkdir(path: string): Promise<void>;
  readdir(path: string): Promise<string[]>;
  exists(path: string): Promise<boolean>;
}

export async function createCapacitorStorageFilesystem(): Promise<StorageFilesystem> {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');

  const directory = Directory.Data;

  async function exists(path: string): Promise<boolean> {
    try {
      await Filesystem.stat({ path, directory });
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/does not exist|not found|ENOENT/i.test(message)) {
        return false;
      }
      console.error(`[CapacitorFilesystem] Error comprobando existencia de "${path}":`, err);
      throw err;
    }
  }

  return {
    async readFile(path: string): Promise<string | null> {
      try {
        const result = await Filesystem.readFile({
          path,
          directory,
          encoding: Encoding.UTF8
        });
        return typeof result.data === 'string' ? result.data : await blobToString(result.data);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (/does not exist|not found|ENOENT/i.test(message)) {
          return null;
        }
        console.error(`[CapacitorFilesystem] Error leyendo "${path}":`, err);
        throw err;
      }
    },

    async writeFile(path: string, data: string): Promise<void> {
      await Filesystem.writeFile({
        path,
        data,
        directory,
        encoding: Encoding.UTF8,
        recursive: true
      });
    },

    async deleteFile(path: string): Promise<void> {
      if (!(await exists(path))) {
        return;
      }
      await Filesystem.deleteFile({ path, directory });
    },

    async rename(from: string, to: string): Promise<void> {
      await Filesystem.rename({
        from,
        to,
        directory,
        toDirectory: directory
      });
    },

    async mkdir(path: string): Promise<void> {
      try {
        await Filesystem.mkdir({ path, directory, recursive: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (/exists|already/i.test(message)) {
          return;
        }
        console.error(`[CapacitorFilesystem] Error creando directorio "${path}":`, err);
        throw err;
      }
    },

    async readdir(path: string): Promise<string[]> {
      try {
        const result = await Filesystem.readdir({ path, directory });
        return (result.files || []).map(file => (typeof file === 'string' ? file : file.name));
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (/does not exist|not found|ENOENT/i.test(message)) {
          return [];
        }
        console.error(`[CapacitorFilesystem] Error listando "${path}":`, err);
        throw err;
      }
    },

    exists
  };
}

async function blobToString(data: Blob): Promise<string> {
  return await data.text();
}
