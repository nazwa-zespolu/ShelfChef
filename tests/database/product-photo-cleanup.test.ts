import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  unlink,
  writeFile,
} from 'node:fs/promises';
import {join, relative} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {deleteAsync, getInfoAsync, resetPhotoFileSystem} from '../helpers/expoFileSystem';
import {sqlite} from '../helpers/sqlite';

let mockPhotoDirectory = '';
jest.mock('react-native', () => ({Platform: {OS: 'ios'}}), {virtual: true});
jest.mock(
  'expo-image-picker',
  () => ({launchImageLibraryAsync: jest.fn()}),
  {virtual: true}
);

import {ProductRepository} from '../../src/infrastructure/ProductRepository';
import {ProductPhotoDraft} from '../../src/infrastructure/productPhotos';
import {cleanupUnusedProductPhotos, discardProductPhotoCopy} from '../../src/infrastructure/productPhotoFiles';
import {resolveProductPhotoUri} from '../../src/infrastructure/productPhotoPaths';
import {db, setupDatabase} from '../../src/infrastructure/db/init';

const {launchImageLibraryAsync} = jest.requireMock('expo-image-picker') as {
  launchImageLibraryAsync: jest.Mock;
};
const pathFor = (uri: string) => join(mockPhotoDirectory, uri);
const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false
  );
const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return {promise, resolve};
};

describe('Unused product photo cleanup with real files and SQLite', () => {
  let products: ProductRepository;
  let source: string;
  let nextFile: number;
  let drafts: ProductPhotoDraft[];
  const metadata = {name: 'Jogurt', brand: 'Mleczarnia', category: 'Nabiał'};
  const photo = async () => {
    const relativePath = `product-photos/product-1000-${++nextFile}.jpg`;
    await mkdir(join(mockPhotoDirectory, 'product-photos'), {recursive: true});
    await writeFile(pathFor(relativePath), 'photo');
    return relativePath;
  };
  const createProduct = async (
    kind: 'generic' | 'specific',
    imageUrl: string
  ) => {
    if (kind === 'generic') {
      return products.saveGenericCatalogProduct({...metadata, imageUrl});
    }
    await products.saveDefinition({
      ...metadata,
      ean: '5901234123457',
      imageUrl,
    });
    return (await products.findCatalogProductByEan('5901234123457'))!;
  };
  const draftWithPhoto = async () => {
    const draft = new ProductPhotoDraft();
    drafts.push(draft);
    const uri = (await draft.select('library'))!;
    expect(await exists(pathFor(uri))).toBe(true);
    return {draft, uri};
  };

  beforeEach(async () => {
    sqlite.reset();
    setupDatabase();
    products = new ProductRepository();
    nextFile = 0;
    drafts = [];
    mockPhotoDirectory = await mkdtemp(
      join(tmpdir(), 'shelfchef-photo-cleanup-')
    );
    source = join(mockPhotoDirectory, 'source.jpg');
    await writeFile(source, 'source');
    resetPhotoFileSystem(mockPhotoDirectory);
    launchImageLibraryAsync.mockReset().mockResolvedValue({
      canceled: false,
      assets: [{uri: pathToFileURL(source).href, width: 800, height: 600}],
    });
  });
  afterEach(async () => {
    for (const draft of drafts) {
      await draft.dispose();
    }
    await rm(mockPhotoDirectory, {recursive: true, force: true});
  });
  afterAll(() => sqlite.close());

  it.each(['generic', 'specific'] as const)(
    'removes replaced, cleared and deleted %s photos after commit without scanning old orphans',
    async (kind) => {
      const oldOrphan = await photo();
      const first = await photo();
      const product = await createProduct(kind, first);
      const second = await photo();
      deleteAsync.mockImplementation(async uri => {
        const path = fileURLToPath(uri);
        const storedPath = relative(mockPhotoDirectory, path);
        const refs = db.execute(
          'SELECT 1 FROM product_catalog WHERE image_url = ? UNION ALL SELECT 1 FROM product_definitions WHERE image_url = ?',
          [storedPath, storedPath]
        ).rows!;
        expect(refs.length).toBe(0);
        await unlink(path);
      });

      await products.updateCatalogProduct(product.id, {
        ...metadata,
        imageUrl: second,
      });
      expect(await exists(pathFor(first))).toBe(false);
      expect(await exists(pathFor(second))).toBe(true);
      await products.updateCatalogProduct(product.id, {
        ...metadata,
        imageUrl: null,
      });
      expect(await exists(pathFor(second))).toBe(false);
      const third = await photo();
      await products.updateCatalogProduct(product.id, {
        ...metadata,
        imageUrl: third,
      });
      await products.deleteCatalogProduct(product.id);
      sqlite.reopen();
      setupDatabase();

      expect(await exists(pathFor(third))).toBe(false);
      expect(await exists(pathFor(oldOrphan))).toBe(true);
      expect(await exists(source)).toBe(true);
      expect(await products.findCatalogProductById(product.id)).toBeNull();
      expect(await products.getCatalogProducts()).toEqual([]);
    }
  );

  it.each(['catalog', 'definition'] as const)(
    'keeps a photo referenced by another %s row until its last use is deleted',
    async (reference) => {
      const shared = await photo();
      const product = await createProduct('generic', shared);
      const other =
        reference === 'catalog'
          ? await products.saveGenericCatalogProduct({
              name: 'Inny produkt',
              imageUrl: shared,
            })
          : await createProduct('specific', shared);
      const otherPhoto = await photo();
      if (reference === 'definition') {
        db.execute('UPDATE product_catalog SET image_url = ? WHERE id = ?', [
          otherPhoto,
          other.id,
        ]);
      }
      await products.updateCatalogProduct(product.id, {
        ...metadata,
        imageUrl: null,
      });
      expect(await exists(pathFor(shared))).toBe(true);
      await products.deleteCatalogProduct(product.id);
      expect(await exists(pathFor(shared))).toBe(true);
      await products.deleteCatalogProduct(other.id);
      expect(await exists(pathFor(shared))).toBe(false);
      if (reference === 'definition') {
        expect(await exists(pathFor(otherPhoto))).toBe(false);
      }
    }
  );

  it('finds and cleans a saved photo relative to a new documents directory', async () => {
    const savedPath = await photo();
    const product = await createProduct('specific', savedPath);
    const newDirectory = join(mockPhotoDirectory, 'new documents');
    await mkdir(newDirectory);
    await rename(pathFor('product-photos'), join(newDirectory, 'product-photos'));
    resetPhotoFileSystem(newDirectory);
    sqlite.reopen();
    setupDatabase();

    const saved = (await products.findCatalogProductById(product.id))!;
    const newPath = join(newDirectory, savedPath);
    const newUri = pathToFileURL(newPath).href;
    expect(saved.imageUrl).toBe(savedPath);
    expect(resolveProductPhotoUri(saved.imageUrl!)).toBe(newUri);
    expect(await readFile(newPath, 'utf8')).toBe('photo');

    await cleanupUnusedProductPhotos([savedPath]);
    expect(deleteAsync).not.toHaveBeenCalled();
    expect(await exists(newPath)).toBe(true);

    await products.deleteCatalogProduct(product.id);
    expect(deleteAsync).toHaveBeenCalledWith(newUri, {idempotent: true});
    expect(await exists(newPath)).toBe(false);
  });

  it.each(['replace', 'metadata-only'] as const)(
    'cleans a shadowed definition photo during a specific %s edit',
    async (operation) => {
      const definitionPhoto = await photo();
      const product = await createProduct('specific', definitionPhoto);
      const catalogPhoto = await photo();
      db.execute('UPDATE product_catalog SET image_url = ? WHERE id = ?', [
        catalogPhoto,
        product.id,
      ]);
      const next = operation === 'replace' ? await photo() : catalogPhoto;
      await products.updateCatalogProduct(product.id, {
        ...metadata,
        ...(operation === 'replace' ? {imageUrl: next} : {}),
      });
      expect(await exists(pathFor(definitionPhoto))).toBe(false);
      expect(await exists(pathFor(catalogPhoto))).toBe(operation !== 'replace');
      expect(await exists(pathFor(next))).toBe(true);
      expect(
        await products.findDefinitionByEan(product.productEan!)
      ).toMatchObject({imageUrl: next});
    }
  );

  it.each(['update', 'delete'] as const)(
    'preserves files and both photo records when the database %s rolls back',
    async (operation) => {
      const uri = await photo();
      const product = await createProduct('specific', uri);
      const next = await photo();
      db.execute(`CREATE TRIGGER fail_catalog_photo BEFORE ${operation.toUpperCase()} ON product_catalog
      BEGIN SELECT RAISE(ABORT, 'catalog write failed'); END`);
      const action =
        operation === 'update'
          ? products.updateCatalogProduct(product.id, {
              ...metadata,
              imageUrl: next,
            })
          : products.deleteCatalogProduct(product.id);
      await expect(action).rejects.toThrow('catalog write failed');
      sqlite.reopen();
      setupDatabase();
      expect(await exists(pathFor(uri))).toBe(true);
      expect(deleteAsync).not.toHaveBeenCalled();
      expect(await products.findCatalogProductById(product.id)).toMatchObject({
        imageUrl: uri,
      });
      expect(
        await products.findDefinitionByEan(product.productEan!)
      ).toMatchObject({imageUrl: uri});
    }
  );

  it('keeps the photo when inventory blocks product deletion', async () => {
    const uri = await photo();
    const product = await createProduct('generic', uri);
    await products.addToInventory('copy', null, product.name, null, product.id);
    await expect(
      products.deleteCatalogProduct(product.id)
    ).rejects.toMatchObject({code: 'in_inventory'});
    expect(await exists(pathFor(uri))).toBe(true);
    expect(deleteAsync).not.toHaveBeenCalled();
  });

  it('keeps a committed update successful when unlink fails and retries cleanup later', async () => {
    const first = await photo();
    const product = await createProduct('generic', first);
    const second = await photo();
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
    deleteAsync.mockRejectedValueOnce(
      new Error('temporary storage error')
    );
    try {
      await expect(
        products.updateCatalogProduct(product.id, {
          ...metadata,
          imageUrl: second,
        })
      ).resolves.toMatchObject({imageUrl: second});
      expect(await exists(pathFor(first))).toBe(true);
      expect(await exists(pathFor(second))).toBe(true);
      expect(warning).toHaveBeenCalledTimes(1);
      await products.updateCatalogProduct(product.id, {...metadata});
      expect(await exists(pathFor(first))).toBe(false);
      expect(await exists(pathFor(second))).toBe(true);
    } finally {
      warning.mockRestore();
    }
  });

  it('keeps the file if references cannot be checked after commit', async () => {
    const first = await photo();
    const product = await createProduct('generic', first);
    const second = await photo();
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const execute = sqlite.execute.bind(sqlite);
    const failure = jest
      .spyOn(sqlite, 'execute')
      .mockImplementation((sql, params) => {
        if (sql.includes('UNION ALL SELECT 1 FROM product_definitions')) {
          throw new Error('reference read failed');
        }
        return execute(sql, params);
      });
    try {
      await expect(
        products.updateCatalogProduct(product.id, {
          ...metadata,
          imageUrl: second,
        })
      ).resolves.toMatchObject({imageUrl: second});
      expect(await exists(pathFor(first))).toBe(true);
      expect(deleteAsync).not.toHaveBeenCalled();
    } finally {
      failure.mockRestore();
      warning.mockRestore();
    }
    await cleanupUnusedProductPhotos([]);
    expect(await exists(pathFor(first))).toBe(false);
  });

  it.each([
    'source',
    'remote',
    'unrecognized filename',
    'path traversal',
  ] as const)('does not remove a %s image', async (kind) => {
    const external =
      kind === 'unrecognized filename'
        ? join(mockPhotoDirectory, 'product-photos', 'imported.jpg')
        : source;
    await mkdir(join(mockPhotoDirectory, 'product-photos'), {recursive: true});
    await writeFile(external, 'source');
    const uri =
      kind === 'remote'
        ? 'https://images.openfoodfacts.org/images/products/5901234123457/front.jpg'
        : kind === 'path traversal'
        ? 'product-photos/../source.jpg'
        : kind === 'unrecognized filename'
        ? 'product-photos/imported.jpg'
        : `file://${external}`;
    const product = await createProduct('generic', uri);
    await products.updateCatalogProduct(product.id, {
      ...metadata,
      imageUrl: null,
    });
    await products.deleteCatalogProduct(product.id);
    expect(await exists(external)).toBe(true);
    expect(deleteAsync).not.toHaveBeenCalled();
  });

  it('treats a photo that disappears before unlink as removed', async () => {
    const uri = await photo();
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
    getInfoAsync.mockImplementationOnce(async fileUri => {
      await unlink(fileURLToPath(fileUri));
      return {exists: true, isDirectory: false};
    });
    try {
      await expect(discardProductPhotoCopy(uri)).resolves.toBe(true);
      expect(warning).not.toHaveBeenCalled();
    } finally {
      warning.mockRestore();
    }
  });

  it('passes legacy and external URIs through and leaves a historical app photo on disk', async () => {
    const savedPath = await photo();
    const legacyUri = pathToFileURL(pathFor(savedPath)).href;
    const product = await createProduct('generic', legacyUri);

    expect(resolveProductPhotoUri(product.imageUrl!)).toBe(legacyUri);
    expect(resolveProductPhotoUri('content://gallery/photo/1')).toBe('content://gallery/photo/1');
    expect(resolveProductPhotoUri('https://images.openfoodfacts.org/photo.jpg')).toBe('https://images.openfoodfacts.org/photo.jpg');

    await products.deleteCatalogProduct(product.id);
    expect(deleteAsync).not.toHaveBeenCalled();
    expect(await exists(pathFor(savedPath))).toBe(true);
  });

  it('defers cleanup while the photo belongs to an in-flight draft save', async () => {
    const {draft, uri} = await draftWithPhoto();
    const written = deferred();
    const finish = deferred();
    let productId = '';
    const save = draft.save(async () => {
      productId = (
        await products.saveGenericCatalogProduct({...metadata, imageUrl: uri})
      ).id;
      written.resolve();
      await finish.promise;
      return true;
    });
    try {
      await written.promise;
      const next = await photo();
      await products.updateCatalogProduct(productId, {
        ...metadata,
        imageUrl: next,
      });
      expect(await exists(pathFor(uri))).toBe(true);
      await draft.dispose();
      expect(await exists(pathFor(uri))).toBe(true);
      finish.resolve();
      await save;
      expect(await exists(pathFor(uri))).toBe(false);
      expect(await exists(pathFor(next))).toBe(true);
    } finally {
      finish.resolve();
      await save;
    }
  });

  it('preserves a photo referenced by a committed product even if the persistence callback throws', async () => {
    const {draft, uri} = await draftWithPhoto();
    let productId = '';
    await expect(
      draft.save(async () => {
        productId = (
          await products.saveGenericCatalogProduct({...metadata, imageUrl: uri})
        ).id;
        throw new Error('read after save failed');
      })
    ).rejects.toThrow('read after save failed');
    await draft.dispose();
    sqlite.reopen();
    setupDatabase();
    expect(await exists(pathFor(uri))).toBe(true);
    expect(await products.findCatalogProductById(productId)).toMatchObject({
      imageUrl: uri,
    });
    await products.deleteCatalogProduct(productId);
    expect(await exists(pathFor(uri))).toBe(false);
  });

  it('rechecks references if another product uses the photo while the filesystem check is pending', async () => {
    const first = await photo();
    const product = await createProduct('generic', first);
    const next = await photo();
    const started = deferred();
    const finish = deferred();
    getInfoAsync.mockImplementationOnce(async uri => {
      started.resolve();
      await finish.promise;
      return {exists: await exists(fileURLToPath(uri))};
    });
    const save = products.updateCatalogProduct(product.id, {
      ...metadata,
      imageUrl: next,
    });
    try {
      await started.promise;
      await products.saveGenericCatalogProduct({
        name: 'Inny produkt',
        imageUrl: first,
      });
      finish.resolve();
      await save;
      expect(await exists(pathFor(first))).toBe(true);
      expect(await exists(pathFor(next))).toBe(true);
    } finally {
      finish.resolve();
      await save;
    }
  });

  it('rejects storing a URI while its native unlink is already in progress', async () => {
    const first = await photo();
    const product = await createProduct('generic', first);
    const next = await photo();
    const started = deferred();
    const finish = deferred();
    deleteAsync.mockImplementationOnce(async uri => {
      started.resolve();
      await finish.promise;
      await unlink(fileURLToPath(uri));
    });
    const save = products.updateCatalogProduct(product.id, {
      ...metadata,
      imageUrl: next,
    });
    try {
      await started.promise;
      await expect(
        products.saveGenericCatalogProduct({
          name: 'Inny produkt',
          imageUrl: first,
        })
      ).rejects.toThrow('Product photo is being deleted');
      await expect(
        products.saveDefinition({
          ean: '5901111111111',
          name: 'Inny produkt',
          imageUrl: first,
        })
      ).rejects.toThrow('Product photo is being deleted');
      await expect(
        products.updateCatalogProduct(product.id, {
          ...metadata,
          imageUrl: first,
        })
      ).rejects.toThrow('Product photo is being deleted');
      await expect(
        products.saveGenericCatalogProduct({...metadata, imageUrl: first})
      ).resolves.toMatchObject({id: product.id, imageUrl: next});
      finish.resolve();
      await save;
      expect(
        await products.findCatalogProductByNormalizedName(
          'generic',
          'inny produkt'
        )
      ).toBeNull();
      expect(await exists(pathFor(first))).toBe(false);
      expect(await exists(pathFor(next))).toBe(true);
    } finally {
      finish.resolve();
      await save;
    }
  });
});
