# API reference

All exports come from the package root:

```typescript
import {
  Dinar,
  parseDinar,
  formatDinar,
  dinarInWords,
  MoneyError,
  type MoneyErrorCode,
  type RoundingMode,
  type FormatOptions,
  type WordsOptions,
} from '@bakissation/dinar';
```

## `Dinar`

Immutable Algerian Dinar amount, stored as integer centimes (1 DA = 100 centimes).

### Constructors (static)

| Method | Description |
|---|---|
| `Dinar.fromCentimes(centimes: number)` | From an integer number of centimes. Throws if not a safe integer. |
| `Dinar.fromDinars(dinars: number)` | From a dinar amount (`5000`, `806.5`). Float-safe (parsed via string). |
| `Dinar.fromString(value: string)` | From human/CSV text. See [`parseDinar`](#parsedinar) for the accepted grammar. |
| `Dinar.zero()` | A zero amount. |
| `Dinar.sum(amounts: Dinar[])` | Sum a list of amounts (empty list → zero). Only the total has to be in range. |

### Accessors

| Member | Returns | Description |
|---|---|---|
| `.centimes` | `number` | Integer centimes. |
| `.toCentimes()` | `number` | Integer centimes — the minor-units value gateways expect. |
| `.toDinars()` | `number` | Decimal dinars (lossy `number`; display/interop only). |

### Arithmetic

| Method | Description |
|---|---|
| `.add(other)` | Sum of two amounts. |
| `.subtract(other)` | Difference. |
| `.multiply(factor, rounding?)` | Multiply by a scalar, taken as it is written (`1.005` is 1005/1000); exact before it is rounded once (default `half-up`). |
| `.multiplyRatio(numerator, denominator, rounding?)` | Multiply by a ratio of two whole numbers that no decimal holds, e.g. `.multiplyRatio(100, 119)` to take 19% VAT out. |
| `.percentage(percent, rounding?)` | `percent`% of the amount, e.g. `.percentage(19)` for 19% VAT. |
| `.allocate(weights)` | Split into parts proportional to `weights`, taken as they are written: pass `[5, 1]`, not `[5/6, 1/6]`; distributing the remainder so the parts sum back exactly. Returns `Dinar[]`. |
| `.split(parts)` | Split into `parts` equal shares (remainder-free). Returns `Dinar[]`. |
| `.negate()` | Sign-flipped amount. |
| `.abs()` | Absolute value. |

### Comparison & predicates

| Method | Returns |
|---|---|
| `.compare(other)` | `-1` \| `0` \| `1` |
| `.equals(other)` | `boolean` |
| `.greaterThan` / `.greaterThanOrEqual` / `.lessThan` / `.lessThanOrEqual` | `boolean` |
| `.isZero()` / `.isPositive()` / `.isNegative()` | `boolean` |

### Output

| Method | Description |
|---|---|
| `.format(options?)` | Localized string, e.g. `"1 234,56 DA"`. See [`FormatOptions`](#formatoptions). |
| `.inWords(options?)` | In words, e.g. `"mille deux cents dinars et quatre-vingts centimes"`. See [`dinarInWords`](#dinarinwords). |
| `.toString()` | Default `format()`. |
| `.toJSON()` | Integer centimes — round-trips via `fromCentimes`. |

## `RoundingMode`

`'half-up'` (default) · `'half-even'` · `'floor'` · `'ceil'`. See [overview → Rounding](./overview.md#rounding).

## `parseDinar`

```typescript
parseDinar(input: string): number   // → integer centimes
```

Float-safe parser. Grammar:

- **Whitespace** (incl. NBSP / narrow / thin) is always a **thousands** separator.
- `.` and `,` are accepted; the **last** one is the **decimal point**, earlier ones are thousands separators (`"1.234,56"` and `"1,234.56"` both → `123456`). The earlier ones must all be the same: `"1,234.567,89"` is refused.
- A **lone** `,` or `.` is the decimal point (`"806,5"` → `80650`).
- Currency tokens (`DA`, `DZD`, `dinars`, `دج`, `دينار`) are tolerated at either end, not between digits (`"12da34"` is refused). Arabic separators (`٫` `٬`) and direction marks are tolerated, the comma of an Arabic keyboard (`،`) is a comma; Arabic-Indic/Persian digits are normalized.
- At least one digit: a separator alone is refused.
- More than two decimals are rounded **half-up** to the centime.

Throws `MoneyError` (`PARSE_ERROR` or `OVERFLOW`) on empty/malformed/too-large input.

## `formatDinar`

```typescript
formatDinar(centimes: number, options?: FormatOptions): string
```

Formats integer centimes as a localized string via `Intl.NumberFormat`.

### `FormatOptions`

| Option | Type | Default | Description |
|---|---|---|---|
| `locale` | `'fr'` \| `'ar'` | `'fr'` | `fr-DZ` or `ar-DZ`. Both use Western digits (Algerian convention); only separators and symbol differ. |
| `symbol` | `boolean` | `true` | Append the currency symbol (`DA` / `دج`). |
| `group` | `'locale'` \| `'narrow-space'` \| `'full-stop'` | `'locale'` | The sign between thousands: the one of the locale, or the same one in both languages (`1 234,56` with U+202F, `1.234,56`). |

> Exact grouping/decimal glyphs come from the platform's `Intl`/ICU data, so don't hard-code separator characters in assertions.

## `dinarInWords`

```typescript
dinarInWords(centimes: number, options?: WordsOptions): string
```

Says integer centimes in words, in French (`locale: 'fr'`, the default) or in Arabic (`'ar'`):

```typescript
dinarInWords(120080);                    // "mille deux cents dinars et quatre-vingts centimes"
dinarInWords(120080, { locale: 'ar' });  // "ألف ومائتا دينار وثمانون سنتيما"
```

- The centimes are always said, zero included. A negative amount starts with `moins` or `ناقص`.
- A fraction of a centime is rounded, as `formatDinar` does. Zero has no sign.
- French has the spelling before 1990, as in Algerian official texts: a hyphen under a hundred only.
- Arabic is in the nominative, without vowel marks, as the Journal officiel writes its amounts.

Throws `MoneyError` (`NOT_FINITE` or `OVERFLOW`) on what is no amount.

## `MoneyError`

```typescript
class MoneyError extends Error {
  readonly code: MoneyErrorCode;
}
```

`MoneyErrorCode` = `'NOT_FINITE'` | `'NOT_INTEGER'` | `'OVERFLOW'` | `'PARSE_ERROR'` | `'INVALID_INPUT'`. Branch on `code`, not the message.
