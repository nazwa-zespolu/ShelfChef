type Uri = string | {uri: string};

export const createDirectory = jest.fn<void, [string, {idempotent?: boolean}]>();
export const copyFile = jest.fn<Promise<void>, [string, string]>().mockResolvedValue(undefined);

export const Paths = {
  document: {uri: 'file:///documents/'},
  join(base: Uri, ...parts: string[]): string {
    const uri = typeof base === 'string' ? base : base.uri;
    return parts.length ? [uri.replace(/\/+$/, ''), ...parts].join('/') : uri;
  },
};

export function storedPhotoPath(uri: string): string {
  return uri.slice(Paths.document.uri.length);
}

export class Directory {
  readonly uri: string;

  constructor(base: Uri, name: string) {
    this.uri = `${Paths.join(base, name)}/`;
  }

  create(options: {idempotent?: boolean} = {}): void {
    createDirectory(this.uri, options);
  }
}

export class File {
  readonly uri: string;

  constructor(base: Uri, ...parts: string[]) {
    this.uri = Paths.join(base, ...parts);
  }

  copy(destination: File): Promise<void> {
    return copyFile(this.uri, destination.uri);
  }
}
