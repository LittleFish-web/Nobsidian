import type { DatabaseCellValue, DatabaseColumn, DatabaseRow } from '../types/note';

export interface EvaluatedCell {
  display: string;
  numeric: number | null;
  isFormula: boolean;
  error?: string;
}

export function colIndexToLetter(index: number): string {
  let n = index;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function letterToColIndex(letters: string): number {
  const upper = letters.toUpperCase();
  let col = 0;
  for (let i = 0; i < upper.length; i += 1) {
    col = col * 26 + (upper.charCodeAt(i) - 64);
  }
  return col - 1;
}

type Scalar = number | string | boolean | null;

type Token =
  | { type: 'number'; value: number }
  | { type: 'string'; value: string }
  | { type: 'ident'; value: string }
  | { type: 'cell'; col: number; row: number }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' }
  | { type: 'comma' }
  | { type: 'colon' };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = expr.length;

  while (i < len) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i += 1;
      continue;
    }
    if (ch === ',' || ch === ';') {
      tokens.push({ type: 'comma' });
      i += 1;
      continue;
    }
    if (ch === ':') {
      tokens.push({ type: 'colon' });
      i += 1;
      continue;
    }

    // Two-char comparison operators
    const two = expr.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>' || two === '!=') {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    if ('+-*/^=<>'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }

    // Quoted string
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      let str = '';
      while (i < len && expr[i] !== quote) {
        str += expr[i];
        i += 1;
      }
      if (i < len && expr[i] === quote) i += 1;
      tokens.push({ type: 'string', value: str });
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < len && /[0-9]/.test(expr[i + 1]))) {
      let numStr = '';
      while (i < len && /[0-9.]/.test(expr[i])) {
        numStr += expr[i];
        i += 1;
      }
      const parsed = Number(numStr);
      if (Number.isNaN(parsed)) {
        throw new Error('#ERR!');
      }
      tokens.push({ type: 'number', value: parsed });
      continue;
    }

    // Cell ref or function identifier
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < len && /[a-zA-Z0-9_]/.test(expr[i])) {
        ident += expr[i];
        i += 1;
      }
      const cellMatch = ident.match(/^([A-Za-z]+)([1-9][0-9]*)$/);
      if (cellMatch) {
        tokens.push({
          type: 'cell',
          col: letterToColIndex(cellMatch[1]),
          row: Number(cellMatch[2]) - 1,
        });
      } else {
        tokens.push({ type: 'ident', value: ident.toUpperCase() });
      }
      continue;
    }

    throw new Error('#ERR!');
  }

  return tokens;
}

function toNumber(val: Scalar): number {
  if (typeof val === 'number') return val;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return 0;
    const n = Number(trimmed);
    if (!Number.isNaN(n)) return n;
  }
  return 0;
}

function toNumericIfValid(val: Scalar): number | null {
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function isTruthy(val: Scalar): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const upper = val.trim().toUpperCase();
    return upper !== '' && upper !== 'FALSE' && upper !== '0';
  }
  return false;
}

export function evaluateDatabaseCell(
  rows: DatabaseRow[],
  columns: DatabaseColumn[],
  rowIdx: number,
  colIdx: number,
  visiting: Set<string> = new Set(),
): EvaluatedCell {
  const row = rows[rowIdx];
  const col = columns[colIdx];
  if (!row || !col) {
    return { display: '', numeric: null, isFormula: false };
  }

  const raw: DatabaseCellValue = row.cells[col.id] ?? null;
  if (raw === null || raw === undefined) {
    return { display: '', numeric: null, isFormula: false };
  }

  if (typeof raw === 'boolean') {
    return { display: raw ? 'Ya' : 'Tidak', numeric: raw ? 1 : 0, isFormula: false };
  }

  if (typeof raw === 'number') {
    return {
      display: Number.isFinite(raw) ? String(raw) : '',
      numeric: Number.isFinite(raw) ? raw : null,
      isFormula: false,
    };
  }

  const str = String(raw);
  if (!str.trim().startsWith('=')) {
    const num = toNumericIfValid(str);
    return { display: str, numeric: num, isFormula: false };
  }

  const cellKey = `${rowIdx}:${colIdx}`;
  if (visiting.has(cellKey)) {
    return { display: '#CYCLE!', numeric: null, isFormula: true, error: '#CYCLE!' };
  }

  const nextVisiting = new Set(visiting);
  nextVisiting.add(cellKey);

  const getCellScalar = (r: number, c: number): Scalar => {
    if (r < 0 || r >= rows.length || c < 0 || c >= columns.length) return null;
    const ev = evaluateDatabaseCell(rows, columns, r, c, nextVisiting);
    if (ev.error) {
      throw new Error(ev.error);
    }
    if (ev.numeric !== null) return ev.numeric;
    return ev.display;
  };

  const getRangeScalars = (
    startCol: number,
    startRow: number,
    endCol: number,
    endRow: number,
  ): Scalar[] => {
    const minC = Math.max(0, Math.min(startCol, endCol));
    const maxC = Math.min(columns.length - 1, Math.max(startCol, endCol));
    const minR = Math.max(0, Math.min(startRow, endRow));
    const maxR = Math.min(rows.length - 1, Math.max(startRow, endRow));
    const out: Scalar[] = [];
    for (let r = minR; r <= maxR; r += 1) {
      for (let c = minC; c <= maxC; c += 1) {
        out.push(getCellScalar(r, c));
      }
    }
    return out;
  };

  try {
    const tokens = tokenize(str.trim().slice(1));
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseComparison = (): Scalar => {
      let left = parseAddSub();
      while (true) {
        const t = peek();
        if (
          t?.type === 'op' &&
          (t.value === '=' ||
            t.value === '<>' ||
            t.value === '!=' ||
            t.value === '<' ||
            t.value === '<=' ||
            t.value === '>' ||
            t.value === '>=')
        ) {
          consume();
          const right = parseAddSub();
          switch (t.value) {
            case '=':
              left = left === right || String(left ?? '') === String(right ?? '');
              break;
            case '<>':
            case '!=':
              left = left !== right && String(left ?? '') !== String(right ?? '');
              break;
            case '<':
              left = toNumber(left) < toNumber(right);
              break;
            case '<=':
              left = toNumber(left) <= toNumber(right);
              break;
            case '>':
              left = toNumber(left) > toNumber(right);
              break;
            case '>=':
              left = toNumber(left) >= toNumber(right);
              break;
          }
        } else {
          break;
        }
      }
      return left;
    };

    const parseAddSub = (): Scalar => {
      let left = parseMulDiv();
      while (true) {
        const t = peek();
        if (t?.type === 'op' && (t.value === '+' || t.value === '-')) {
          consume();
          const right = parseMulDiv();
          left = t.value === '+' ? toNumber(left) + toNumber(right) : toNumber(left) - toNumber(right);
        } else {
          break;
        }
      }
      return left;
    };

    const parseMulDiv = (): Scalar => {
      let left = parsePower();
      while (true) {
        const t = peek();
        if (t?.type === 'op' && (t.value === '*' || t.value === '/')) {
          consume();
          const right = parsePower();
          const rNum = toNumber(right);
          if (t.value === '/') {
            if (rNum === 0) throw new Error('#DIV/0!');
            left = toNumber(left) / rNum;
          } else {
            left = toNumber(left) * rNum;
          }
        } else {
          break;
        }
      }
      return left;
    };

    const parsePower = (): Scalar => {
      const base = parseUnary();
      const t = peek();
      if (t?.type === 'op' && t.value === '^') {
        consume();
        const exp = parsePower();
        return Math.pow(toNumber(base), toNumber(exp));
      }
      return base;
    };

    const parseUnary = (): Scalar => {
      const t = peek();
      if (t?.type === 'op' && (t.value === '-' || t.value === '+')) {
        consume();
        const val = parseUnary();
        return t.value === '-' ? -toNumber(val) : toNumber(val);
      }
      return parsePrimary();
    };

    const parseArgList = (): Scalar[] => {
      const args: Scalar[] = [];
      if (peek()?.type === 'paren' && (peek() as { type: 'paren'; value: '(' | ')' }).value === ')') {
        consume();
        return args;
      }
      while (pos < tokens.length) {
        const cur = peek();
        const next = tokens[pos + 1];
        if (cur?.type === 'cell' && next?.type === 'colon') {
          const start = consume() as { type: 'cell'; col: number; row: number };
          consume(); // colon
          const end = consume();
          if (end?.type !== 'cell') throw new Error('#ERR!');
          args.push(...getRangeScalars(start.col, start.row, end.col, end.row));
        } else {
          args.push(parseComparison());
        }
        const sep = peek();
        if (sep?.type === 'comma') {
          consume();
        } else if (sep?.type === 'paren' && sep.value === ')') {
          consume();
          break;
        } else {
          throw new Error('#ERR!');
        }
      }
      return args;
    };

    const parsePrimary = (): Scalar => {
      const t = peek();
      if (!t) throw new Error('#ERR!');

      if (t.type === 'number') {
        consume();
        return t.value;
      }
      if (t.type === 'string') {
        consume();
        return t.value;
      }
      if (t.type === 'cell') {
        consume();
        return getCellScalar(t.row, t.col);
      }
      if (t.type === 'paren' && t.value === '(') {
        consume();
        const val = parseComparison();
        const close = consume();
        if (close?.type !== 'paren' || close.value !== ')') {
          throw new Error('#ERR!');
        }
        return val;
      }
      if (t.type === 'ident') {
        consume();
        if (t.value === 'TRUE') return true;
        if (t.value === 'FALSE') return false;

        const open = consume();
        if (open?.type !== 'paren' || open.value !== '(') {
          throw new Error('#NAME?');
        }

        if (t.value === 'IF') {
          const cond = parseComparison();
          let whenTrue: Scalar = true;
          let whenFalse: Scalar = false;
          if (peek()?.type === 'comma') {
            consume();
            whenTrue = parseComparison();
          }
          if (peek()?.type === 'comma') {
            consume();
            whenFalse = parseComparison();
          }
          const close = consume();
          if (close?.type !== 'paren' || close.value !== ')') {
            throw new Error('#ERR!');
          }
          return isTruthy(cond) ? whenTrue : whenFalse;
        }

        const args = parseArgList();
        const numericArgs = args
          .map((a) => toNumericIfValid(a))
          .filter((n): n is number => n !== null);

        switch (t.value) {
          case 'SUM':
            return numericArgs.reduce((acc, n) => acc + n, 0);
          case 'AVERAGE':
          case 'AVG':
            return numericArgs.length
              ? numericArgs.reduce((acc, n) => acc + n, 0) / numericArgs.length
              : 0;
          case 'COUNT':
            return numericArgs.length;
          case 'COUNTA':
            return args.filter((a) => a !== null && String(a).trim() !== '').length;
          case 'MIN':
            return numericArgs.length ? Math.min(...numericArgs) : 0;
          case 'MAX':
            return numericArgs.length ? Math.max(...numericArgs) : 0;
          case 'ROUND': {
            const val = toNumber(args[0] ?? 0);
            const digits = Math.max(0, Math.round(toNumber(args[1] ?? 0)));
            const factor = Math.pow(10, digits);
            return Math.round(val * factor) / factor;
          }
          default:
            throw new Error('#NAME?');
        }
      }

      throw new Error('#ERR!');
    };

    const result = parseComparison();
    if (pos < tokens.length) {
      throw new Error('#ERR!');
    }

    if (typeof result === 'number') {
      const rounded = Number.isInteger(result) ? result : Number(result.toFixed(4));
      return {
        display: String(rounded),
        numeric: rounded,
        isFormula: true,
      };
    }
    if (typeof result === 'boolean') {
      return {
        display: result ? 'TRUE' : 'FALSE',
        numeric: result ? 1 : 0,
        isFormula: true,
      };
    }
    const displayStr = result === null ? '' : String(result);
    return {
      display: displayStr,
      numeric: toNumericIfValid(displayStr),
      isFormula: true,
    };
  } catch (err) {
    const code = err instanceof Error ? err.message : '#ERR!';
    return {
      display: code,
      numeric: null,
      isFormula: true,
      error: code,
    };
  }
}
