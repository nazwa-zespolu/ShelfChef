import React from 'react';
import {ActivityIndicator, AppState, Button, Image, Linking, Platform, Text, TextInput} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {getCameraPermissionsAsync, launchImageLibraryAsync, requestCameraPermissionsAsync} from 'expo-image-picker';
import {deleteAsync} from 'expo-file-system/legacy';
import {copyFile, storedPhotoPath} from '../test-support/photoFileSystem';
import {cameraPermission, cancelledPhoto, pickedPhoto} from '../test-support/photoPicker';
import {CameraView} from 'expo-camera';
import ProductScannerView from '../ProductScannerView';
import {ProductRepository} from '../infrastructure/ProductRepository';
import {ScanToAdd} from '../app/ScanToAdd';
import {CatalogProduct, ProductDefinition} from '../domain/types';
import {DraggableBottomSheet} from '../shopping-lists/modals/DraggableBottomSheet';
import {openDatabase} from '../infrastructure/db/client';

const mockShowToast = jest.fn();

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return {promise, resolve, reject};
}

const mockGetAvailableLenses = jest.fn<Promise<string[]>, []>();
jest.mock('expo-camera', () => {
  const {useImperativeHandle} = require('react');
  return {
    CameraView: jest.fn(({ref}) => {
      useImperativeHandle(ref, () => ({getAvailableLensesAsync: mockGetAvailableLenses}));
      return null;
    }),
  };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({top: 0, right: 0, bottom: 0, left: 0}),
}));
jest.mock('lucide-react-native', () => {
  const {View: MockIcon} = require('react-native');
  return {Camera: MockIcon, ImagePlus: MockIcon, Trash2: MockIcon, ArrowLeft: MockIcon, ChevronRight: MockIcon, Package: MockIcon, Search: MockIcon};
});
jest.mock('../components/AppToast', () => ({
  AppToast: () => null,
  useAppToast: () => ({toast: null, toastAnim: {}, showToast: mockShowToast}),
}));
jest.mock('../shopping-lists/modals/DraggableBottomSheet', () => ({
  DraggableBottomSheet: ({visible, children, handleContent, overlay}: {visible: boolean; children: React.ReactNode; handleContent?: React.ReactNode; overlay?: React.ReactNode}) =>
    visible ? <>{handleContent}{children}{overlay}</> : null,
}));

describe('UI: ProductScannerView product adding', () => {
  // The app opens the database in setupDatabase() before any screen mounts.
  beforeAll(() => openDatabase());

  let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
  const saveGeneric = jest.spyOn(ProductRepository.prototype, 'saveGenericCatalogProduct');
  const saveDefinition = jest.spyOn(ProductRepository.prototype, 'saveDefinition');
  const addToInventoryBatch = jest.spyOn(ProductRepository.prototype, 'addToInventoryBatch');
  const getCatalog = jest.spyOn(ProductRepository.prototype, 'getCatalogProducts');
  const findDefinition = jest.spyOn(ProductRepository.prototype, 'findDefinitionByEan');
  const findByName = jest.spyOn(ProductRepository.prototype, 'findCatalogProductByNormalizedName');
  const findById = jest.spyOn(ProductRepository.prototype, 'findCatalogProductById');
  const scan = jest.spyOn(ScanToAdd.prototype, 'execute');
  const checkCameraPermission = jest.mocked(getCameraPermissionsAsync);
  const requestCameraPermission = jest.mocked(requestCameraPermissionsAsync);
  const appState = jest.spyOn(AppState, 'addEventListener');
  const onProductAdded = jest.fn();
  const existing: ProductDefinition = {
    ean: '5901234123457', name: 'Żurek', brand: 'Spichlerz', category: 'Zupy',
    imageUrl: 'file:///photos/soup.jpg',
  };
  const generic: CatalogProduct = {
    id: 'catalog-soup', name: 'Żurek', normalizedName: 'żurek', kind: 'generic', productEan: null,
    brand: 'Domowa kuchnia', category: 'Zupy', imageUrl: 'file:///photos/generic-soup.jpg',
    parentCatalogProductId: null, createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAvailableLenses.mockReset().mockResolvedValue(['Back Camera']);
    checkCameraPermission.mockReset().mockResolvedValue(cameraPermission(true));
    requestCameraPermission.mockReset().mockResolvedValue(cameraPermission(false));
    appState.mockReset().mockReturnValue({remove: jest.fn()});
    getCatalog.mockResolvedValue([]);
    findDefinition.mockReset().mockResolvedValue(null);
    findByName.mockReset().mockResolvedValue(null);
    findById.mockReset().mockResolvedValue(null);
    jest.mocked(launchImageLibraryAsync).mockReset().mockResolvedValue(cancelledPhoto);
    saveDefinition.mockReset().mockResolvedValue();
    addToInventoryBatch.mockReset();
    scan.mockReset().mockResolvedValue({fallback: 'manual', ean: existing.ean});
    saveGeneric.mockReset().mockImplementation(async value => ({
      id: 'catalog-sauce',
      name: value.name.trim(),
      normalizedName: value.name.trim().toLowerCase(),
      kind: 'generic',
      productEan: null,
      brand: value.brand?.trim() || null,
      category: value.category?.trim() || null,
      imageUrl: value.imageUrl ?? null,
      parentCatalogProductId: null,
      createdAt: '2026-10-22T10:00:00.000Z',
      updatedAt: '2026-10-22T10:00:00.000Z',
    }));
    addToInventoryBatch.mockResolvedValue();
  });

  afterEach(async () => {
    await act(() => renderer?.unmount());
    renderer = undefined;
  });

  afterAll(() => {
    saveGeneric.mockRestore();
    saveDefinition.mockRestore();
    addToInventoryBatch.mockRestore();
    getCatalog.mockRestore();
    findDefinition.mockRestore();
    findByName.mockRestore();
    findById.mockRestore();
    scan.mockRestore();
    appState.mockRestore();
  });

  const button = (label: string) => {
    const match = renderer!.root.findAll(node => typeof node.props.onPress === 'function').find(node =>
      node.findAllByType(Text).some(text => text.props.children === label),
    );
    expect(match).toBeDefined();
    return match!;
  };

  const press = async (label: string) => {
    await act(async () => { await button(label).props.onPress(); });
  };

  const input = (placeholder: string) => renderer!.root.findAllByType(TextInput)
    .find(node => node.props.placeholder === placeholder)!;

  const expectSharedFields = (product: {name: string; brand?: string; category?: string}, editable: boolean) => {
    for (const [placeholder, value] of [
      ['Np. Domowy zakwas', product.name], ['Np. Barilla', product.brand ?? ''],
      ['Np. Produkty suche', product.category ?? ''],
    ]) {
      expect(input(placeholder).props.value).toBe(value);
      expect(input(placeholder).props.editable).toBe(editable);
    }
  };

  const changeInput = async (placeholder: string, value: string) => {
    const field = input(placeholder);
    expect(field).toBeDefined();
    await act(async () => { field.props.onChangeText(value); });
  };

  const camera = () => renderer!.root.findAllByType(CameraView);

  const readCode = async (data: string, type = 'ean13') => {
    const [scanner] = camera();
    expect(scanner).toBeDefined();
    await act(async () => { scanner.props.onBarcodeScanned({type, data}); });
  };

  // The scanner accepts a code after three matching reads in a row.
  const scanCode = async (data: string, type = 'ean13') => {
    for (let i = 0; i < 3; i += 1) {
      await readCode(data, type);
    }
  };

  const screenTexts = () => renderer!.root.findAllByType(Text).map(node => node.props.children);

  const openForm = async () => {
    await act(async () => {
      renderer = ReactTestRenderer.create(<ProductScannerView onProductAdded={onProductAdded} />);
    });
    await press('Dodaj ręcznie');
    await changeInput('Np. Domowy zakwas', '  Domowy sos  ');
  };

  const matchGeneric = (product = generic) => {
    findByName.mockImplementation(async (kind, name) => kind === 'generic' && name === product.normalizedName ? product : null);
    findById.mockResolvedValue(product);
  };

  const expectGenericFields = (product = generic) => {
    expect(input('Np. Domowy zakwas').props.editable).toBe(true);
    for (const [placeholder, value] of [
      ['Np. Barilla', product.brand ?? ''], ['Np. Produkty suche', product.category ?? ''],
    ]) {
      expect(input(placeholder).props.value).toBe(value);
      expect(input(placeholder).props.editable).toBe(false);
    }
    expect(input('Np. 5901234123457').props.value.trim()).toBe('');
    expect(button('Galeria').props.disabled).toBe(true);
  };

  it('releases the scanner camera while the manual form is open so the photo camera can start', async () => {
    await act(async () => {
      renderer = ReactTestRenderer.create(<ProductScannerView onProductAdded={onProductAdded} />);
    });
    expect(camera()).toHaveLength(1);

    await press('Dodaj ręcznie');
    expect(camera()).toHaveLength(0);
    expect(button('Aparat')).toBeDefined();

    await press('Zamknij');
    expect(camera()).toHaveLength(1);
  });

  it('scans EAN-13, EAN-8 and UPC-A with the back camera', async () => {
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
    expect(camera()[0].props.facing).toBe('back');
    expect(camera()[0].props.barcodeScannerSettings).toEqual({barcodeTypes: ['ean13', 'ean8', 'upc_a']});
  });

  it('looks up a scanned UPC-A as the equivalent EAN-13', async () => {
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
    await scanCode('036000291452', 'upc_a');

    expect(scan).toHaveBeenCalledTimes(1);
    expect(scan).toHaveBeenCalledWith({ean: '0036000291452'});
    expect(input('Np. Domowy zakwas')).toBeUndefined();
    expect(renderer!.root.findAllByType(TextInput)[0].props.value).toBe('0036000291452');
  });

  it('accepts one scan when the camera reports the same code repeatedly', async () => {
    const pending = deferred<ProductDefinition>();
    scan.mockReturnValue(pending.promise);
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
    const onBarcodeScanned = camera()[0].props.onBarcodeScanned;
    await act(async () => {
      for (let i = 0; i < 6; i += 1) {
        onBarcodeScanned({type: 'ean13', data: existing.ean});
      }
    });
    expect(camera()[0].props.onBarcodeScanned).toBeUndefined();
    await act(async () => { onBarcodeScanned({type: 'ean13', data: existing.ean}); });
    await act(async () => { pending.resolve(existing); });

    expect(scan).toHaveBeenCalledTimes(1);
    expect(camera()[0].props.onBarcodeScanned).toBeUndefined();
    await press('Zamknij');
    expect(camera()[0].props.onBarcodeScanned).toEqual(expect.any(Function));
  });

  it('treats a manually entered UPC-A and a scanned EAN-13 as the same product', async () => {
    findDefinition.mockImplementation(async ean => ean === '0036000291452' ? {ean, name: 'Sos'} : null);
    await openForm();
    await changeInput('Np. 5901234123457', '036000291452');
    expect(findDefinition).toHaveBeenLastCalledWith('0036000291452');
    expect(input('Np. Domowy zakwas').props.value).toBe('Sos');
    await press('Zapisz i dodaj');

    expect(saveDefinition).not.toHaveBeenCalled();
    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String)], '0036000291452', null, null);
  });

  it('waits for three matching reads before looking up a code', async () => {
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
    await readCode(existing.ean);
    await readCode(existing.ean);
    expect(scan).not.toHaveBeenCalled();
    await readCode(existing.ean);
    expect(scan).toHaveBeenCalledTimes(1);
    expect(scan).toHaveBeenCalledWith({ean: existing.ean});
  });

  it('does not accept a misread that is read fewer than three times', async () => {
    const misread = '5901234123464';
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
    for (const code of [misread, existing.ean, misread, existing.ean]) {
      await readCode(code);
    }
    expect(scan).not.toHaveBeenCalled();
    await readCode(existing.ean);
    expect(scan).toHaveBeenCalledTimes(1);
    expect(scan).toHaveBeenCalledWith({ean: existing.ean});
  });

  it('accepts a code while another barcode in view is reported in turn', async () => {
    const other = '5901234123464';
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
    for (const code of [existing.ean, other, existing.ean, other]) {
      await readCode(code);
    }
    expect(scan).not.toHaveBeenCalled();
    await readCode(existing.ean);
    expect(scan).toHaveBeenCalledTimes(1);
    expect(scan).toHaveBeenCalledWith({ean: existing.ean});
  });

  it('does not count reads more than a second apart as consecutive', async () => {
    const now = jest.spyOn(Date, 'now');
    try {
      await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
      for (const time of [10_000, 11_001, 12_002]) {
        now.mockReturnValue(time);
        await readCode(existing.ean);
      }
      expect(scan).not.toHaveBeenCalled();
      for (const time of [12_500, 13_000]) {
        now.mockReturnValue(time);
        await readCode(existing.ean);
      }
      expect(scan).toHaveBeenCalledTimes(1);
    } finally {
      now.mockRestore();
    }
  });

  it('ignores scanned codes that are not valid EANs', async () => {
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
    await scanCode('5901234123458');
    await scanCode('12345');
    expect(scan).not.toHaveBeenCalled();
  });

  it('shows the no-camera state when the camera cannot start and lets the user retry', async () => {
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
    await act(async () => { camera()[0].props.onMountError({message: 'No camera'}); });

    expect(camera()).toHaveLength(0);
    expect(screenTexts()).toContain('Nie udało się uruchomić aparatu.');
    await press('Spróbuj ponownie');
    expect(camera()).toHaveLength(1);
  });

  it('shows the no-camera state on iOS when there is no back camera and no mount error is reported', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'ios');
    mockGetAvailableLenses.mockResolvedValueOnce([]);
    try {
      await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
      expect(camera()).toHaveLength(0);
      expect(screenTexts()).toContain('Nie udało się uruchomić aparatu.');

      await press('Spróbuj ponownie');
      expect(mockGetAvailableLenses).toHaveBeenCalledTimes(2);
      expect(camera()).toHaveLength(1);
    } finally {
      platform.restore();
    }
  });

  it('does not query lenses on Android, where expo-camera does not support it', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
      expect(mockGetAvailableLenses).not.toHaveBeenCalled();
      expect(camera()).toHaveLength(1);
    } finally {
      platform.restore();
    }
  });

  it.each(['success', 'error'] as const)('looks up only the first of two codes confirmed before a render and scans again after its %s', async outcome => {
    const other = '5901234123464';
    const pending = deferred<ProductDefinition>();
    scan.mockReturnValueOnce(pending.promise);
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
    const onBarcodeScanned = camera()[0].props.onBarcodeScanned;
    await act(async () => {
      for (const data of [existing.ean, existing.ean, existing.ean, other, other, other]) {
        onBarcodeScanned({type: 'ean13', data});
      }
    });
    expect(scan.mock.calls).toEqual([[{ean: existing.ean}]]);

    await act(async () => {
      if (outcome === 'success') { pending.resolve(existing); }
      else { pending.reject(new Error('lookup failed')); }
    });
    if (outcome === 'success') {
      await press('Zamknij');
    }
    await scanCode(other);
    expect(scan).toHaveBeenCalledTimes(2);
    expect(scan).toHaveBeenLastCalledWith({ean: other});
  });

  it('starts counting reads from zero after the manual form closes', async () => {
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
    const now = jest.spyOn(Date, 'now').mockReturnValue(10_000);
    try {
      await readCode(existing.ean);
      await readCode(existing.ean);
      await press('Dodaj ręcznie');
      await press('Zamknij');
      now.mockReturnValue(10_900);
      await readCode(existing.ean);
      await readCode(existing.ean);
      expect(scan).not.toHaveBeenCalled();
      await readCode(existing.ean);
      expect(scan).toHaveBeenCalledTimes(1);
    } finally {
      now.mockRestore();
    }
  });

  it('keeps the back button while the camera permission is being checked', async () => {
    const onRequestClose = jest.fn();
    checkCameraPermission.mockReturnValue(new Promise(() => {}));
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView onRequestClose={onRequestClose} />); });

    expect(camera()).toHaveLength(0);
    expect(renderer!.root.findAllByType(ActivityIndicator)).toHaveLength(1);
    await press('← Wróć');
    expect(onRequestClose).toHaveBeenCalledTimes(1);
  });

  it('previews a scanned product photo and preserves the quantity after closing it', async () => {
    scan.mockResolvedValue(existing);
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView onProductAdded={onProductAdded} />); });
    await scanCode(existing.ean);
    await press('+');
    await act(async () => { renderer!.root.findByProps({testID: 'scanned-photo-preview'}).props.onPress(); });
    expect(renderer!.root.findByProps({testID: 'product-photo-preview-image'}).props.source.uri).toBe(existing.imageUrl);
    await act(async () => { renderer!.root.findByType(DraggableBottomSheet).props.onClose(); });
    expect(addToInventoryBatch).not.toHaveBeenCalled();
    await press('Dodaj');
    expect(addToInventoryBatch).toHaveBeenCalledTimes(1);
    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String), expect.any(String)], existing.ean, null, null);
  });

  it('passes the brand, category and stored photo to the catalog when adding an inventory item', async () => {
    jest.mocked(launchImageLibraryAsync).mockResolvedValue(pickedPhoto('file:///temporary/sauce.jpg'));
    await openForm();
    await changeInput('Np. Barilla', '  Spichlerz  ');
    await changeInput('Np. Produkty suche', '  Przetwory warzywne  ');
    await press('Galeria');
    const photoDestination = copyFile.mock.calls[0][1];

    await act(async () => { renderer!.root.findByProps({testID: 'manual-photo-preview'}).props.onPress(); });
    expect(renderer!.root.findByProps({testID: 'product-photo-preview-image'}).props.source.uri).toBe(photoDestination);
    await act(async () => { renderer!.root.findByType(DraggableBottomSheet).props.onClose(); });
    expectSharedFields({name: '  Domowy sos  ', brand: '  Spichlerz  ', category: '  Przetwory warzywne  '}, true);
    expect(renderer!.root.findAllByProps({testID: 'product-photo-preview'})).toHaveLength(0);
    expect(saveGeneric).not.toHaveBeenCalled();

    await press('Zapisz i dodaj');

    expect(saveGeneric).toHaveBeenCalledWith({
      name: 'Domowy sos',
      brand: 'Spichlerz',
      category: 'Przetwory warzywne',
      imageUrl: storedPhotoPath(photoDestination),
    });
    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String)], null, 'Domowy sos', null, 'catalog-sauce');
    expect(saveDefinition).not.toHaveBeenCalled();
    expect(onProductAdded).toHaveBeenCalledTimes(1);
  });

  it('allows saving without a brand, category or photo', async () => {
    await openForm();
    await changeInput('Np. Barilla', '  ');
    await changeInput('Np. Produkty suche', '  ');

    await press('Zapisz i dodaj');

    expect(saveGeneric).toHaveBeenCalledWith({
      name: 'Domowy sos',
      brand: undefined,
      category: undefined,
      imageUrl: null,
    });
    expect(addToInventoryBatch).toHaveBeenCalledTimes(1);
    expect(onProductAdded).toHaveBeenCalledTimes(1);
  });

  it('opens the catalog without camera permission and returns to the scanner screen', async () => {
    checkCameraPermission.mockResolvedValue(cameraPermission(false));
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });

    await press('Katalog produktów');

    expect(getCatalog).toHaveBeenCalledTimes(1);
    expect(renderer!.root.findAllByType(Text).map(node => node.props.children)).toContain('Katalog jest pusty');
    await act(async () => renderer!.root.findByProps({testID: 'catalog-back'}).props.onPress());
    expect(renderer!.root.findAllByType(Text).map(node => node.props.children)).toContain('Brak zgody na użycie aparatu.');
  });

  it('shows only a spinner while the camera permission request is pending', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'android');
    let resolveRequest!: (permission: ReturnType<typeof cameraPermission>) => void;
    checkCameraPermission.mockResolvedValue(cameraPermission(false));
    requestCameraPermission.mockReturnValueOnce(new Promise(resolve => { resolveRequest = resolve; }));
    try {
      await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
      const texts = () => renderer!.root.findAllByType(Text).map(node => node.props.children);
      let pending!: Promise<void>;
      await act(async () => { pending = renderer!.root.findByType(Button).props.onPress(); });

      expect(renderer!.root.findAllByType(ActivityIndicator)).toHaveLength(1);
      expect(renderer!.root.findAllByType(Button)).toHaveLength(0);
      expect(texts()).not.toContain('Brak zgody na użycie aparatu.');

      await act(async () => {
        resolveRequest(cameraPermission(false, false));
        await pending;
      });
      expect(renderer!.root.findByType(Button).props.title).toBe('Otwórz ustawienia');
    } finally {
      platform.restore();
    }
  });

  it('lets Android request access after a false canAskAgain check and retry after a regular denial', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'android');
    checkCameraPermission.mockResolvedValue(cameraPermission(false, false));
    requestCameraPermission.mockResolvedValueOnce(cameraPermission(false)).mockResolvedValueOnce(cameraPermission(true));
    try {
      await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });

      const action = () => renderer!.root.findByType(Button).props;
      expect(action().title).toBe('Przyznaj dostęp do aparatu');
      expect(requestCameraPermission).not.toHaveBeenCalled();
      await act(() => action().onPress());
      expect(action().title).toBe('Przyznaj dostęp do aparatu');

      await act(() => action().onPress());
      expect(requestCameraPermission).toHaveBeenCalledTimes(2);
      expect(renderer!.root.findAllByType(CameraView)).toHaveLength(1);
    } finally {
      platform.restore();
    }
  });

  it('opens settings again when the app stays active after the first attempt', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'ios');
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    checkCameraPermission.mockResolvedValue(cameraPermission(false, false));
    try {
      await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
      const action = () => renderer!.root.findByType(Button).props;
      expect(action().title).toBe('Otwórz ustawienia');

      await act(() => action().onPress());
      await act(() => action().onPress());

      expect(openSettings).toHaveBeenCalledTimes(2);
    } finally {
      openSettings.mockRestore();
      platform.restore();
    }
  });

  it.each([
    ['android', true],
    ['android', false],
    ['ios', true],
    ['ios', false],
  ] as const)('opens settings after permanent denial on %s and refreshes access on return (granted=%s)', async (os, granted) => {
    const platform = jest.replaceProperty(Platform, 'OS', os);
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    checkCameraPermission.mockResolvedValue(cameraPermission(false, false));
    requestCameraPermission.mockResolvedValue(cameraPermission(false, false));
    try {
      await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView />); });
      const action = () => renderer!.root.findByType(Button).props;
      if (os === 'android') {
        expect(action().title).toBe('Przyznaj dostęp do aparatu');
        await act(() => action().onPress());
      }

      expect(action().title).toBe('Otwórz ustawienia');
      expect(renderer!.root.findAllByType(Text).map(node => node.props.children)).toContain(
        'Dostęp do aparatu jest zablokowany. Włącz go w ustawieniach aplikacji, aby skanować produkty.',
      );
      await act(() => action().onPress());
      expect(openSettings).toHaveBeenCalledTimes(1);
      expect(requestCameraPermission).toHaveBeenCalledTimes(os === 'android' ? 1 : 0);

      checkCameraPermission.mockResolvedValue(cameraPermission(granted, false));
      const onStateChange = appState.mock.calls.find(([event]) => event === 'change')![1];
      await act(async () => onStateChange('active'));

      if (granted) {
        expect(renderer!.root.findAllByType(CameraView)).toHaveLength(1);
      } else {
        expect(action().title).toBe(os === 'ios' ? 'Otwórz ustawienia' : 'Przyznaj dostęp do aparatu');
      }
    } finally {
      openSettings.mockRestore();
      platform.restore();
    }
  });

  it('loads and locks shared metadata and photo while allowing quantities and expiry for new copies', async () => {
    findDefinition.mockResolvedValue(existing);
    await openForm();
    await changeInput('Np. 5901234123457', existing.ean);

    expectSharedFields(existing, false);
    expect(input('Np. 5901234123457').props.editable).toBe(true);
    expect(renderer!.root.findAllByType(Image).some(image => image.props.source.uri === existing.imageUrl)).toBe(true);
    expect(button('Galeria').props.disabled).toBe(true);
    expect(button('Aparat').props.disabled).toBe(true);
    expect(button('Usuń zdjęcie').props.disabled).toBe(true);
    await act(async () => { renderer!.root.findByProps({testID: 'manual-photo-preview'}).props.onPress(); });
    expect(renderer!.root.findByProps({testID: 'product-photo-preview-image'}).props.source.uri).toBe(existing.imageUrl);
    await act(async () => { renderer!.root.findByProps({testID: 'product-photo-preview-close'}).props.onPress(); });
    expectSharedFields(existing, false);
    await press('+');
    await press('Ustaw datę');
    await press('Zapisz i dodaj');

    expect(saveDefinition).not.toHaveBeenCalled();
    expect(saveGeneric).not.toHaveBeenCalled();
    expect(addToInventoryBatch).toHaveBeenCalledTimes(1);
    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String), expect.any(String)], existing.ean, null, expect.any(String));
    expect(onProductAdded).toHaveBeenCalledTimes(1);
  });

  it('adds a known EAN without requiring a manually entered name and keeps missing metadata empty', async () => {
    findDefinition.mockResolvedValue({ean: existing.ean, name: existing.name});
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView onProductAdded={onProductAdded} />); });
    await press('Dodaj ręcznie');
    await changeInput('Np. Barilla', 'Draft brand');
    await changeInput('Np. Produkty suche', 'Draft category');
    await changeInput('Np. 5901234123457', existing.ean);

    expectSharedFields({name: existing.name}, false);
    await press('Zapisz i dodaj');

    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String)], existing.ean, null, null);
    expect(saveDefinition).not.toHaveBeenCalled();
    expect(onProductAdded).toHaveBeenCalledTimes(1);
  });

  it.each(['', '123', '5901234123464'])(
    'restores the manual draft and photo when a known EAN changes to "%s"',
    async nextEan => {
      findDefinition.mockImplementation(async ean => ean === existing.ean ? existing : null);
      jest.mocked(launchImageLibraryAsync).mockResolvedValue(pickedPhoto('file:///temporary/draft.jpg'));
      await openForm();
      await changeInput('Np. Barilla', 'Draft brand');
      await changeInput('Np. Produkty suche', 'Draft category');
      await press('Galeria');
      const draftImage = copyFile.mock.calls[0][1];
      await changeInput('Np. 5901234123457', existing.ean);
      await changeInput('Np. 5901234123457', nextEan);

      expectSharedFields({name: '  Domowy sos  ', brand: 'Draft brand', category: 'Draft category'}, true);
      expect(button('Galeria').props.disabled).toBe(false);
      expect(renderer!.root.findAllByType(Image).some(image => image.props.source.uri === draftImage)).toBe(true);
      if (!nextEan) {
        await press('Zapisz i dodaj');
        expect(saveGeneric).toHaveBeenCalledWith({
          name: 'Domowy sos', brand: 'Draft brand', category: 'Draft category', imageUrl: storedPhotoPath(draftImage),
        });
        expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String)], null, 'Domowy sos', null, 'catalog-sauce');
      }
    },
  );

  it.each(['success', 'error'])(
    'ignores a late lookup %s after switching to another EAN',
    async outcome => {
      const first = deferred<ProductDefinition | null>();
      const second = {...existing, ean: '5901234123464', name: 'Inny produkt'};
      findDefinition.mockImplementation(ean => ean === existing.ean ? first.promise : Promise.resolve(second));
      await openForm();
      await changeInput('Np. 5901234123457', existing.ean);
      expect(button('Zapisz i dodaj').props.disabled).toBe(true);
      await press('Zapisz i dodaj');
      expect(addToInventoryBatch).not.toHaveBeenCalled();
      await changeInput('Np. 5901234123457', second.ean);
      expectSharedFields(second, false);

      await act(async () => {
        if (outcome === 'success') { first.resolve(existing); }
        else { first.reject(new Error('stale lookup failed')); }
      });

      expectSharedFields(second, false);
      expect(button('Zapisz i dodaj').props.disabled).toBe(false);
      await press('Zapisz i dodaj');
      expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String)], second.ean, null, null);
    },
  );

  it.each(['clear', 'close'])(
    'ignores a pending lookup after %s and keeps the current form editable',
    async action => {
      const pending = deferred<ProductDefinition | null>();
      findDefinition.mockReturnValue(pending.promise);
      await openForm();
      await changeInput('Np. 5901234123457', existing.ean);
      if (action === 'clear') {
        await changeInput('Np. 5901234123457', '');
      } else {
        await press('Zamknij');
        await press('Dodaj ręcznie');
      }
      await act(async () => { pending.resolve(existing); });

      expectSharedFields({name: action === 'clear' ? '  Domowy sos  ' : ''}, true);
      expect(button('Zapisz i dodaj').props.disabled).toBe(false);
      expect(input('Np. 5901234123457').props.value).toBe('');
    },
  );

  it('blocks saving after a failed EAN lookup and allows retry without losing the draft', async () => {
    findDefinition.mockRejectedValueOnce(new Error('read failed')).mockResolvedValue(existing);
    await openForm();
    await changeInput('Np. 5901234123457', existing.ean);

    expect(button('Zapisz i dodaj').props.disabled).toBe(true);
    await press('Zapisz i dodaj');
    expect(saveDefinition).not.toHaveBeenCalled();
    expect(addToInventoryBatch).not.toHaveBeenCalled();
    await press('Ponów sprawdzenie EAN');
    expectSharedFields(existing, false);
    await changeInput('Np. 5901234123457', '');
    expectSharedFields({name: '  Domowy sos  '}, true);
  });

  it('does not restart or block a completed lookup when only EAN whitespace changes', async () => {
    findDefinition.mockResolvedValue(existing);
    await openForm();
    await changeInput('Np. 5901234123457', existing.ean);
    await changeInput('Np. 5901234123457', ` ${existing.ean} `);

    expect(findDefinition).toHaveBeenCalledTimes(1);
    expectSharedFields(existing, false);
    expect(button('Zapisz i dodaj').props.disabled).toBe(false);
  });

  it('saves metadata for an unknown EAN and adds a copy of the persisted definition', async () => {
    const saved = {...existing, name: 'Domowy sos', brand: 'Draft brand', category: 'Draft category', imageUrl: undefined};
    saveDefinition.mockImplementation(async () => { findDefinition.mockResolvedValue(saved); });
    await openForm();
    await changeInput('Np. Barilla', '  Draft brand  ');
    await changeInput('Np. Produkty suche', '  Draft category  ');
    await changeInput('Np. 5901234123457', existing.ean);
    expect(input('Np. Domowy zakwas').props.editable).toBe(true);
    await press('Zapisz i dodaj');

    expect(saveDefinition).toHaveBeenCalledWith(saved);
    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String)], existing.ean, null, null);
    expect(saveGeneric).not.toHaveBeenCalled();
    expect(onProductAdded).toHaveBeenCalledTimes(1);
  });

  it('uses a product created after the lookup instead of saving stale draft metadata', async () => {
    await openForm();
    await changeInput('Np. 5901234123457', existing.ean);
    findDefinition.mockResolvedValue(existing);
    await press('Zapisz i dodaj');

    expect(saveDefinition).not.toHaveBeenCalled();
    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String)], existing.ean, null, null);
    expect(mockShowToast).toHaveBeenLastCalledWith(expect.stringContaining(existing.name));
  });

  it('guards duplicate saves and dismissal during an inventory write', async () => {
    const pending = deferred<void>();
    findDefinition.mockResolvedValue(existing);
    addToInventoryBatch.mockReturnValue(pending.promise);
    await openForm();
    await changeInput('Np. 5901234123457', existing.ean);
    const save = button('Zapisz i dodaj').props.onPress;
    await act(async () => { save(); save(); });

    expect(addToInventoryBatch).toHaveBeenCalledTimes(1);
    expect(input('Np. 5901234123457').props.editable).toBe(false);
    await press('Zamknij');
    expect(input('Np. 5901234123457')).toBeDefined();
    await act(async () => { pending.resolve(); });
    expect(onProductAdded).toHaveBeenCalledTimes(1);
    expect(renderer!.root.findAllByType(TextInput)).toHaveLength(0);
  });

  it('preserves the form after a failed write and allows retry', async () => {
    findDefinition.mockResolvedValue(existing);
    addToInventoryBatch.mockRejectedValueOnce(new Error('write failed')).mockResolvedValue(undefined);
    await openForm();
    await changeInput('Np. 5901234123457', existing.ean);
    await press('Zapisz i dodaj');

    expectSharedFields(existing, false);
    expect(input('Np. 5901234123457').props.editable).toBe(true);
    expect(mockShowToast).toHaveBeenLastCalledWith('Nie udało się dodać produktu', 'error');
    expect(onProductAdded).not.toHaveBeenCalled();
    await press('Zapisz i dodaj');
    expect(addToInventoryBatch).toHaveBeenCalledTimes(2);
    expect(saveDefinition).not.toHaveBeenCalled();
    expect(onProductAdded).toHaveBeenCalledTimes(1);
  });

  it.each(['scanned', 'manual EAN', 'manual generic'])(
    'submits one five-copy batch and preserves quantity and expiry after a failed %s save',
    async source => {
      if (source === 'scanned') {
        scan.mockResolvedValue(existing);
        await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView onProductAdded={onProductAdded} />); });
        await scanCode(existing.ean);
      } else {
        if (source === 'manual EAN') {
          findDefinition.mockResolvedValue(existing);
        } else {
          matchGeneric();
        }
        await openForm();
        await changeInput(
          source === 'manual EAN' ? 'Np. 5901234123457' : 'Np. Domowy zakwas',
          source === 'manual EAN' ? existing.ean : generic.name,
        );
      }
      for (let i = 0; i < 4; i += 1) {
        await press('+');
      }
      await press('Ustaw datę');
      addToInventoryBatch.mockRejectedValueOnce(new Error('batch write failed')).mockResolvedValue(undefined);
      const submitLabel = source === 'scanned' ? 'Dodaj' : 'Zapisz i dodaj';
      await press(submitLabel);

      expect(addToInventoryBatch).toHaveBeenCalledTimes(1);
      const first = addToInventoryBatch.mock.calls[0];
      expect(first[0]).toHaveLength(5);
      expect(new Set(first[0]).size).toBe(5);
      expect(first[1]).toBe(source === 'manual generic' ? null : existing.ean);
      expect(first[2]).toBe(source === 'manual generic' ? generic.name : null);
      expect(first[3]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(first[4]).toBe(source === 'manual generic' ? generic.id : undefined);
      expect(mockShowToast).toHaveBeenLastCalledWith('Nie udało się dodać produktu', 'error');
      expect(onProductAdded).not.toHaveBeenCalled();
      expect(button(submitLabel).props.disabled).toBe(false);

      await press(submitLabel);
      expect(addToInventoryBatch).toHaveBeenCalledTimes(2);
      const retry = addToInventoryBatch.mock.calls[1];
      expect(retry[0]).toHaveLength(5);
      expect(new Set(retry[0]).size).toBe(5);
      expect(retry.slice(1)).toEqual(first.slice(1));
      expect(saveDefinition).not.toHaveBeenCalled();
      expect(saveGeneric).not.toHaveBeenCalled();
      expect(onProductAdded).toHaveBeenCalledTimes(1);
      expect(mockShowToast).toHaveBeenLastCalledWith(expect.stringContaining('5'));
    },
  );

  it('preserves new product metadata after a definition write fails and retries the save', async () => {
    saveDefinition.mockRejectedValueOnce(new Error('definition write failed'));
    await openForm();
    await changeInput('Np. Barilla', 'Draft brand');
    await changeInput('Np. 5901234123457', existing.ean);
    await press('Zapisz i dodaj');

    expectSharedFields({name: '  Domowy sos  ', brand: 'Draft brand'}, true);
    expect(button('Zapisz i dodaj').props.disabled).toBe(false);
    expect(addToInventoryBatch).not.toHaveBeenCalled();
    expect(onProductAdded).not.toHaveBeenCalled();
    saveDefinition.mockImplementation(async () => {
      findDefinition.mockResolvedValue({...existing, name: 'Domowy sos', brand: 'Draft brand'});
    });
    await press('Zapisz i dodaj');

    expect(saveDefinition).toHaveBeenCalledTimes(2);
    expect(addToInventoryBatch).toHaveBeenCalledTimes(1);
    expect(onProductAdded).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid EAN without querying or writing a definition', async () => {
    await openForm();
    await changeInput('Np. 5901234123457', '5901234123458');
    await press('Zapisz i dodaj');

    expect(findDefinition).not.toHaveBeenCalled();
    expect(saveDefinition).not.toHaveBeenCalled();
    expect(saveGeneric).not.toHaveBeenCalled();
    expect(addToInventoryBatch).not.toHaveBeenCalled();
    expect(mockShowToast).toHaveBeenLastCalledWith('Popraw EAN albo zostaw to pole puste', 'error');
  });

  it('locks local metadata in the scanned manual fallback when the product has appeared locally', async () => {
    findDefinition.mockResolvedValue(existing);
    await act(async () => { renderer = ReactTestRenderer.create(<ProductScannerView onProductAdded={onProductAdded} />); });
    await scanCode(existing.ean);

    expect(scan).toHaveBeenCalledWith({ean: existing.ean});
    const fields = renderer!.root.findAllByType(TextInput);
    expect(fields.map(field => field.props.value)).toEqual([existing.ean, existing.name, existing.brand, existing.category]);
    expect(fields.every(field => field.props.editable === false)).toBe(true);
    await press('Zapisz i dodaj');
    expect(saveDefinition).not.toHaveBeenCalled();
    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String)], existing.ean, null, null);
  });

  it('loads an exact generic name and adds copies by ID without saving shared metadata or resetting quantity and expiry', async () => {
    matchGeneric();
    await openForm();
    await press('+');
    await press('Ustaw datę');
    await changeInput('Np. Domowy zakwas', '  ŻUREK  ');

    expectGenericFields();
    expect(input('Np. Domowy zakwas').props.value).toBe('  ŻUREK  ');
    expect(findByName).toHaveBeenLastCalledWith('generic', 'żurek');
    expect(renderer!.root.findAllByType(Image).some(image => image.props.source.uri === generic.imageUrl)).toBe(true);
    expect(renderer!.root.findByProps({testID: 'manual-product-title'}).props.children).toBe('Dodaj produkt z katalogu');
    await press('Zapisz i dodaj');

    expect(findById).toHaveBeenCalledWith(generic.id);
    expect(saveGeneric).not.toHaveBeenCalled();
    expect(saveDefinition).not.toHaveBeenCalled();
    expect(addToInventoryBatch).toHaveBeenCalledTimes(1);
    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String), expect.any(String)], null, generic.name, expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), generic.id);
  });

  it('restores manual metadata and the selected photo when a matching name is extended or cleared', async () => {
    matchGeneric({...generic, brand: null, category: null, imageUrl: null});
    jest.mocked(launchImageLibraryAsync).mockResolvedValue(pickedPhoto('file:///temporary/draft.jpg'));
    await openForm();
    await changeInput('Np. Barilla', 'Draft brand');
    await changeInput('Np. Produkty suche', 'Draft category');
    await press('Galeria');
    const photo = copyFile.mock.calls[0][1];
    await changeInput('Np. Domowy zakwas', generic.name);
    expectGenericFields({...generic, brand: null, category: null, imageUrl: null});
    expect(renderer!.root.findAllByType(Image)).toHaveLength(0);
    expect(deleteAsync).not.toHaveBeenCalled();

    await changeInput('Np. Domowy zakwas', 'Żurek domowy');
    expectSharedFields({name: 'Żurek domowy', brand: 'Draft brand', category: 'Draft category'}, true);
    expect(renderer!.root.findAllByType(Image).some(image => image.props.source.uri === photo)).toBe(true);
    await changeInput('Np. Domowy zakwas', generic.name);
    await changeInput('Np. Domowy zakwas', '');
    expectSharedFields({name: '', brand: 'Draft brand', category: 'Draft category'}, true);
    await changeInput('Np. Domowy zakwas', 'Żurek domowy');
    await press('Zapisz i dodaj');
    expect(saveGeneric).toHaveBeenCalledWith({name: 'Żurek domowy', brand: 'Draft brand', category: 'Draft category', imageUrl: storedPhotoPath(photo)});
    expect(deleteAsync).not.toHaveBeenCalled();
  });

  it('reuses a completed normalized-name lookup for case and whitespace changes', async () => {
    matchGeneric();
    await openForm();
    await changeInput('Np. Domowy zakwas', generic.name);
    findByName.mockClear();
    await changeInput('Np. Domowy zakwas', '  ŻUREK  ');
    await changeInput('Np. 5901234123457', '  ');
    expectGenericFields();
    expect(findByName).not.toHaveBeenCalled();
    expect(button('Zapisz i dodaj').props.disabled).toBe(false);
  });

  it.each(['name', 'EAN'] as const)('rechecks a matching generic name after a rapid %s change and restoration', async field => {
    matchGeneric();
    await openForm();
    await changeInput('Np. Domowy zakwas', generic.name);
    const change = input(field === 'name' ? 'Np. Domowy zakwas' : 'Np. 5901234123457').props.onChangeText;
    findByName.mockClear();
    await act(async () => {
      change(field === 'name' ? '' : existing.ean);
      change(field === 'name' ? generic.name : '');
    });
    expectGenericFields();
    expect(findByName).toHaveBeenCalledWith('generic', generic.normalizedName);
    expect(button('Zapisz i dodaj').props.disabled).toBe(false);
  });

  it('gives a nonempty EAN priority over name matching and restores the generic match when it is cleared', async () => {
    matchGeneric();
    findDefinition.mockImplementation(async ean => ean === existing.ean ? existing : null);
    await openForm();
    await changeInput('Np. Barilla', 'Draft brand');
    await changeInput('Np. Domowy zakwas', generic.name);
    expectGenericFields();
    await changeInput('Np. 5901234123457', existing.ean);
    expectSharedFields(existing, false);
    for (const ean of ['123', '5901234123464']) {
      await changeInput('Np. 5901234123457', ean);
      expectSharedFields({name: generic.name, brand: 'Draft brand'}, true);
    }
    await changeInput('Np. 5901234123457', '');
    expectGenericFields();
  });

  it.each(['success', 'error'] as const)('ignores a stale name lookup %s after selecting a different generic name', async outcome => {
    const pending = deferred<CatalogProduct | null>();
    const second = {...generic, id: 'other-soup', name: 'Inna zupa', normalizedName: 'inna zupa', brand: 'Other brand'};
    findByName.mockImplementation(async (_kind, name) => name === generic.normalizedName ? pending.promise : name === second.normalizedName ? second : null);
    await openForm();
    await changeInput('Np. Domowy zakwas', generic.name);
    expect(input('Np. Domowy zakwas').props.editable).toBe(true);
    expect(button('Zapisz i dodaj').props.disabled).toBe(true);
    await press('Zapisz i dodaj');
    expect(saveGeneric).not.toHaveBeenCalled();
    await changeInput('Np. Domowy zakwas', second.name);
    expectGenericFields(second);
    await act(async () => {
      if (outcome === 'success') { pending.resolve(generic); }
      else { pending.reject(new Error('stale name lookup')); }
    });
    expectGenericFields(second);
    expect(button('Zapisz i dodaj').props.disabled).toBe(false);
  });

  it.each(['clear', 'EAN', 'close'] as const)('ignores a pending generic result after %s', async action => {
    const pending = deferred<CatalogProduct | null>();
    findByName.mockImplementation(async (_kind, name) => name === generic.normalizedName ? pending.promise : null);
    findDefinition.mockResolvedValue(existing);
    await openForm();
    await changeInput('Np. Barilla', 'Draft brand');
    await changeInput('Np. Domowy zakwas', generic.name);
    if (action === 'clear') {
      await changeInput('Np. Domowy zakwas', '');
    } else if (action === 'EAN') {
      await changeInput('Np. 5901234123457', existing.ean);
    } else {
      await press('Zamknij');
      await press('Dodaj ręcznie');
    }
    await act(async () => { pending.resolve(generic); });
    if (action === 'EAN') {
      expectSharedFields(existing, false);
    } else {
      expectSharedFields({name: '', brand: action === 'clear' ? 'Draft brand' : ''}, true);
    }
  });

  it('blocks a failed name lookup, permits retry and keeps the entered name editable', async () => {
    await openForm();
    await changeInput('Np. Barilla', 'Draft brand');
    findByName.mockRejectedValueOnce(new Error('read failed')).mockResolvedValue(generic);
    await changeInput('Np. Domowy zakwas', generic.name);
    expect(input('Np. Domowy zakwas').props.editable).toBe(true);
    expect(button('Zapisz i dodaj').props.disabled).toBe(true);
    await press('Zapisz i dodaj');
    expect(saveGeneric).not.toHaveBeenCalled();
    expect(addToInventoryBatch).not.toHaveBeenCalled();
    await press('Ponów sprawdzenie nazwy');
    expectGenericFields();
    expect(button('Zapisz i dodaj').props.disabled).toBe(false);
  });

  it('uses an exact generic lookup without selecting an EAN or matching a name prefix', async () => {
    matchGeneric();
    await openForm();
    await changeInput('Np. Domowy zakwas', 'Żur');
    expectSharedFields({name: 'Żur'}, true);
    expect(findByName).toHaveBeenLastCalledWith('generic', 'żur');
    expect(findDefinition).not.toHaveBeenCalled();
    expect(input('Np. 5901234123457').props.value).toBe('');
    await press('Zapisz i dodaj');
    expect(saveGeneric).toHaveBeenCalledWith({name: 'Żur', brand: undefined, category: undefined, imageUrl: null});
    expect(saveDefinition).not.toHaveBeenCalled();
  });

  it('discards only the unused manual photo draft after adding copies of a matched generic product', async () => {
    matchGeneric();
    jest.mocked(launchImageLibraryAsync).mockResolvedValue(pickedPhoto('file:///temporary/draft.jpg'));
    await openForm();
    await press('Galeria');
    const path = copyFile.mock.calls[0][1];
    await changeInput('Np. Domowy zakwas', generic.name);
    expect(deleteAsync).not.toHaveBeenCalled();
    await press('Zapisz i dodaj');
    expect(deleteAsync).toHaveBeenCalledTimes(1);
    expect(deleteAsync).toHaveBeenCalledWith(path, {idempotent: true});
    expect(saveGeneric).not.toHaveBeenCalled();
  });

  it('does not recreate a matched product that disappeared and allows retry when it is available again', async () => {
    matchGeneric();
    await openForm();
    await changeInput('Np. Domowy zakwas', generic.name);
    findById.mockResolvedValueOnce(null);
    await press('Zapisz i dodaj');
    expect(saveGeneric).not.toHaveBeenCalled();
    expect(addToInventoryBatch).not.toHaveBeenCalled();
    expectGenericFields();
    await press('Zapisz i dodaj');
    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String)], null, generic.name, null, generic.id);
  });

  it('uses the stored catalog data when a generic product appeared after an empty lookup', async () => {
    await openForm();
    await changeInput('Np. Barilla', 'Stale brand');
    const stored = {...generic, name: 'DOMOWY SOS', normalizedName: 'domowy sos'};
    saveGeneric.mockResolvedValue(stored);
    await press('Zapisz i dodaj');
    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String)], null, stored.name, null, stored.id);
    expect(mockShowToast).toHaveBeenLastCalledWith(expect.stringContaining(stored.name));
  });

  it('protects a persisted generic photo after an inventory write fails and retries without saving the catalog again', async () => {
    jest.mocked(launchImageLibraryAsync).mockResolvedValue(pickedPhoto('file:///temporary/draft.jpg'));
    addToInventoryBatch.mockRejectedValueOnce(new Error('write failed')).mockResolvedValue(undefined);
    await openForm();
    await press('Galeria');
    for (let i = 0; i < 4; i += 1) {
      await press('+');
    }
    await press('Zapisz i dodaj');
    const stored = await saveGeneric.mock.results[0].value as CatalogProduct;
    findById.mockResolvedValue(stored);
    expect(deleteAsync).not.toHaveBeenCalled();
    expect(input('Np. Barilla').props.editable).toBe(false);
    await press('Zapisz i dodaj');
    expect(saveGeneric).toHaveBeenCalledTimes(1);
    expect(addToInventoryBatch).toHaveBeenCalledTimes(2);
    expect(addToInventoryBatch.mock.calls.map(([ids]) => ids.length)).toEqual([5, 5]);
    expect(deleteAsync).not.toHaveBeenCalled();
  });

  it('protects a new EAN photo after a failed batch and retries without saving its definition again', async () => {
    jest.mocked(launchImageLibraryAsync).mockResolvedValue(pickedPhoto('file:///temporary/draft.jpg'));
    saveDefinition.mockImplementation(async definition => { findDefinition.mockResolvedValue(definition); });
    addToInventoryBatch.mockRejectedValueOnce(new Error('batch write failed')).mockResolvedValue(undefined);
    await openForm();
    await press('Galeria');
    await changeInput('Np. 5901234123457', existing.ean);
    for (let i = 0; i < 4; i += 1) {
      await press('+');
    }
    await press('Zapisz i dodaj');
    expect(saveDefinition).toHaveBeenCalledTimes(1);
    expect(saveDefinition.mock.calls[0][0].imageUrl).toMatch(/^product-photos\//);
    expect(deleteAsync).not.toHaveBeenCalled();
    expect(onProductAdded).not.toHaveBeenCalled();

    await press('Zapisz i dodaj');
    expect(saveDefinition).toHaveBeenCalledTimes(1);
    expect(addToInventoryBatch.mock.calls.map(([ids]) => ids.length)).toEqual([5, 5]);
    expect(deleteAsync).not.toHaveBeenCalled();
    expect(onProductAdded).toHaveBeenCalledTimes(1);
  });

  it('cleans the unused manual photo when an EAN definition wins the race during saving', async () => {
    jest.mocked(launchImageLibraryAsync).mockResolvedValue(pickedPhoto('file:///temporary/draft.jpg'));
    saveDefinition.mockImplementation(async () => { findDefinition.mockResolvedValue(existing); });
    await openForm();
    await press('Galeria');
    const path = copyFile.mock.calls[0][1];
    await changeInput('Np. 5901234123457', existing.ean);
    await press('Zapisz i dodaj');

    expect(saveDefinition).toHaveBeenCalledWith(expect.objectContaining({imageUrl: storedPhotoPath(path)}));
    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String)], existing.ean, null, null);
    expect(deleteAsync).toHaveBeenCalledTimes(1);
    expect(deleteAsync).toHaveBeenCalledWith(path, {idempotent: true});
    expect(onProductAdded).toHaveBeenCalledTimes(1);
  });

  it('cleans the unused photo if a generic product was created after the lookup and kept its own photo', async () => {
    jest.mocked(launchImageLibraryAsync).mockResolvedValue(pickedPhoto('file:///temporary/draft.jpg'));
    await openForm();
    await press('Galeria');
    const path = copyFile.mock.calls[0][1];
    const stored = {...generic, name: 'Domowy sos', normalizedName: 'domowy sos'};
    saveGeneric.mockResolvedValue(stored);
    await press('Zapisz i dodaj');
    expect(addToInventoryBatch).toHaveBeenCalledWith([expect.any(String)], null, stored.name, null, stored.id);
    expect(deleteAsync).toHaveBeenCalledTimes(1);
    expect(deleteAsync).toHaveBeenCalledWith(path, {idempotent: true});
  });

  it.each(['name', 'EAN'] as const)('communicates a %s match in the existing header while keeping loading and success messages out of the form', async lookup => {
    await openForm();
    const nameResult = deferred<CatalogProduct | null>();
    const eanResult = deferred<ProductDefinition | null>();
    if (lookup === 'name') {
      findByName.mockReturnValueOnce(nameResult.promise);
    } else {
      findDefinition.mockReturnValueOnce(eanResult.promise);
    }
    const title = () => renderer!.root.findByProps({testID: 'manual-product-title'});
    const originalHeader = title();
    const expectNoLookupMessages = () => {
      const texts = renderer!.root.findAllByType(Text).map(node => node.props.children);
      expect(texts).not.toContain('Sprawdzam nazwę w lokalnym katalogu…');
      expect(texts).not.toContain('Sprawdzam EAN w lokalnym katalogu…');
      expect(texts).not.toContain('Produkt jest już w katalogu');
    };
    expect(title().props.children).toBe('Dodaj produkt ręcznie');
    await changeInput(lookup === 'name' ? 'Np. Domowy zakwas' : 'Np. 5901234123457', lookup === 'name' ? generic.name : existing.ean);
    expect(title()).toBe(originalHeader);
    expect(title().props.children).toBe('Dodaj produkt ręcznie');
    expectNoLookupMessages();
    expect(button('Zapisz i dodaj').props.disabled).toBe(true);
    await act(async () => {
      if (lookup === 'name') { nameResult.resolve(generic); }
      else { eanResult.resolve(existing); }
    });
    expect(title()).toBe(originalHeader);
    expect(title().props.children).toBe('Dodaj produkt z katalogu');
    expectNoLookupMessages();
    expect(button('Zapisz i dodaj').props.disabled).toBe(false);
    await changeInput(lookup === 'name' ? 'Np. Domowy zakwas' : 'Np. 5901234123457', '');
    expect(title().props.children).toBe('Dodaj produkt ręcznie');
    expectNoLookupMessages();
  });
});
