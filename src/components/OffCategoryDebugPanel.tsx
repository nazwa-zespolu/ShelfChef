// TEMPORARY (recipe_module, step 0): shows the raw Open Food Facts categories of a
// scanned product so category coverage can be checked by hand. Remove this file,
// SHOW_OFF_CATEGORY_DEBUG and OpenFoodFactsClient.fetchCategoryDebugInfo afterwards.
import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import {getOpenFoodFactsClient} from '../app/services';
import {
  OpenFoodFactsCategoryDebugInfo,
  OpenFoodFactsClientError,
} from '../infrastructure/OpenFoodFactsClient';
import {colors} from '../theme/colors';

export const SHOW_OFF_CATEGORY_DEBUG = true;

type LoadState =
  | {status: 'loading'}
  | {status: 'loaded'; info: OpenFoodFactsCategoryDebugInfo}
  | {status: 'error'; message: string};

// Tags outside the `en:` namespace are usually free text that is not in the taxonomy.
const isSuspiciousTag = (tag: string) => !tag.startsWith('en:');

// Every scan adds or replaces its EAN's row, and the whole table is logged as TSV,
// so the last block in the Metro console can be pasted straight into a spreadsheet.
const TABLE_HEADER = ['EAN', 'Nazwa', 'Status', 'Liczba tagów', 'Kategorie OFF', 'Analiza', 'Alergeny'];
const scannedRows = new Map<string, string[]>();
const cell = (value: string) => value.replace(/[\t\r\n]+/g, ' ').trim();

const logScan = (ean: string, name: string, state: Exclude<LoadState, {status: 'loading'}>) => {
  const row =
    state.status === 'loaded'
      ? [
          ean,
          state.info.productName ?? name,
          state.info.categoriesTags.length === 0 ? 'brak tagów' : 'ok',
          String(state.info.categoriesTags.length),
          state.info.categoriesTags.join(', '),
          state.info.ingredientsAnalysisTags.join(', '),
          state.info.allergensTags.join(', '),
        ]
      : [ean, name, state.message, '0', '', '', ''];
  scannedRows.set(ean, row.map(cell));
  const table = [TABLE_HEADER, ...scannedRows.values()].map(columns => columns.join('\t')).join('\n');
  console.log(`[OFF-CAT] ${scannedRows.size} produktów\n${table}\n[OFF-CAT] koniec`);
};

const describeError = (error: unknown) => {
  if (error instanceof OpenFoodFactsClientError) {
    return error.code === 'NOT_FOUND' ? 'Brak produktu w OFF' : `Błąd OFF: ${error.code}`;
  }
  return 'Błąd OFF';
};

export function OffCategoryDebugPanel({ean, name}: {ean: string; name: string}) {
  const [state, setState] = useState<LoadState>({status: 'loading'});
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setState({status: 'loading'});
    getOpenFoodFactsClient()
      .fetchCategoryDebugInfo(ean)
      .then(
        info => ({status: 'loaded', info}) as const,
        error => ({status: 'error', message: describeError(error)}) as const,
      )
      .then(result => {
        logScan(ean, name, result);
        if (!cancelled) {
          setState(result);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [ean, name]);

  const summary =
    state.status === 'loading'
      ? 'Kategorie OFF: pobieram…'
      : state.status === 'error'
        ? `Kategorie OFF: ${state.message}`
        : state.info.categoriesTags.length === 0
          ? 'Kategorie OFF: BRAK TAGÓW'
          : `Kategorie OFF: ${state.info.categoriesTags.length} tagów, najbardziej szczegółowy: ${
              state.info.categoriesTags[state.info.categoriesTags.length - 1]
            }`;

  return (
    <View testID="off-category-debug" style={styles.box}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={expanded ? 'Zwiń kategorie OFF' : 'Rozwiń kategorie OFF'}
        disabled={state.status !== 'loaded'}
        onPress={() => setExpanded(value => !value)}
        style={styles.header}>
        {state.status === 'loading' ? <ActivityIndicator size="small" color={colors.textMuted} /> : null}
        <Text style={styles.summary}>
          {state.status === 'loaded' ? (expanded ? '▾ ' : '▸ ') : ''}
          {summary}
        </Text>
      </Pressable>
      {expanded && state.status === 'loaded' ? (
        <View style={styles.details}>
          {state.info.categoriesTags.map((tag, index) => (
            <Text key={tag} selectable style={[styles.tag, isSuspiciousTag(tag) && styles.suspicious]}>
              {`${'  '.repeat(Math.min(index, 8))}${index + 1}. ${tag}${isSuspiciousTag(tag) ? '  ⚠ spoza en:' : ''}`}
            </Text>
          ))}
          <Text selectable style={styles.meta}>
            categories: {state.info.categoriesText ?? '—'}
          </Text>
          <Text selectable style={styles.meta}>
            analysis: {state.info.ingredientsAnalysisTags.join(', ') || '—'}
          </Text>
          <Text selectable style={styles.meta}>
            allergens: {state.info.allergensTags.join(', ') || '—'}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.textMuted,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  summary: {
    flex: 1,
    fontSize: 12,
    color: colors.textSecondary,
    fontFamily: 'monospace',
  },
  details: {
    marginTop: 6,
    gap: 2,
  },
  tag: {
    fontSize: 12,
    color: colors.textPrimary,
    fontFamily: 'monospace',
  },
  suspicious: {
    color: colors.danger,
  },
  meta: {
    marginTop: 4,
    fontSize: 11,
    color: colors.textSecondary,
    fontFamily: 'monospace',
  },
});
