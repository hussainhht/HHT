/**
 * Exact rational numbers backed by BigInt.
 *
 * Ported from LinearLab `lib/math/rational.ts:8-163` (arithmetic) and
 * `lib/math/rational.ts:166-231` (parsing). Values are immutable, stored in
 * lowest terms with a positive denominator, so equal rationals always have
 * identical `num`/`den` fields.
 */

export type FractionErrorCode = 'invalid' | 'zero-denominator' | 'division-by-zero'

/** Typed failure raised for malformed input, zero denominators and division by zero. */
export class FractionError extends Error {
  readonly code: FractionErrorCode

  constructor(code: FractionErrorCode, message: string) {
    super(message)
    this.name = 'FractionError'
    this.code = code
  }
}

const MAX_INPUT_LENGTH = 40
const MAX_EXPONENT = 30

/** Integer, decimal or scientific notation; a fraction is two of these around one slash. */
const NUMBER_PATTERN = /^([+-]?)(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d+))?$/i

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a
  let y = b < 0n ? -b : b
  while (y !== 0n) {
    const remainder = x % y
    x = y
    y = remainder
  }
  return x
}

function pow10(exponent: number): bigint {
  return 10n ** BigInt(exponent)
}

/** Normalises typographic minus signs, fraction slashes and whitespace from pasted text. */
function normalizeText(input: string): string {
  return input
    .replace(/[−‒–—﹣－]/g, '-')
    .replace(/⁄/g, '/')
    .replace(/\s+/g, '')
}

function invalidMessage(input: string): string {
  return `"${input.trim()}" is not a number. Use an integer, decimal, or fraction such as -3, 0.25, or 1/3.`
}

export class Fraction {
  readonly num: bigint
  readonly den: bigint

  private constructor(num: bigint, den: bigint) {
    this.num = num
    this.den = den
    Object.freeze(this)
  }

  static readonly ZERO = new Fraction(0n, 1n)
  static readonly ONE = new Fraction(1n, 1n)

  /** Parses a trusted number or string. Throws `FractionError` instead of defaulting to 0. */
  static from(value: number | string): Fraction {
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) {
        throw new FractionError('invalid', `Cannot convert ${String(value)} to a fraction.`)
      }
      return Fraction.parseText(String(value))
    }
    return Fraction.parseText(value)
  }

  /** Builds num/den in lowest terms with a positive denominator. */
  private static create(num: bigint, den: bigint): Fraction {
    if (den === 0n) throw new FractionError('zero-denominator', 'The denominator cannot be 0.')
    if (num === 0n) return Fraction.ZERO
    const sign = den < 0n ? -1n : 1n
    const divisor = gcd(num, den)
    return new Fraction((sign * num) / divisor, (sign * den) / divisor)
  }

  /** Parses "3", "-3/4", "0.125", " 2 / -6 " or "1e-3". */
  private static parseText(input: string): Fraction {
    const text = normalizeText(input)
    if (text === '') throw new FractionError('invalid', 'Enter a number.')
    if (text.length > MAX_INPUT_LENGTH) {
      throw new FractionError('invalid', `Use at most ${MAX_INPUT_LENGTH} characters.`)
    }

    const parts = text.split('/')
    if (parts.length > 2) {
      throw new FractionError('invalid', `"${input.trim()}" has more than one "/". Write a single fraction such as 2/3.`)
    }

    const numerator = Fraction.parseDecimal(parts[0] ?? '')
    if (numerator === null) throw new FractionError('invalid', invalidMessage(input))
    if (parts.length === 1) return numerator

    const denominator = Fraction.parseDecimal(parts[1] ?? '')
    if (denominator === null) throw new FractionError('invalid', invalidMessage(input))
    if (denominator.isZero()) throw new FractionError('zero-denominator', 'The denominator cannot be 0.')
    return numerator.div(denominator)
  }

  /** One side of a fraction: integer, decimal or scientific notation. */
  private static parseDecimal(text: string): Fraction | null {
    const match = NUMBER_PATTERN.exec(text)
    if (match === null) return null

    const sign = match[1] ?? ''
    const body = match[2] ?? ''
    const exponentText = match[3]
    const dot = body.indexOf('.')
    const intPart = dot === -1 ? body : body.slice(0, dot)
    const fracPart = dot === -1 ? '' : body.slice(dot + 1)
    const exponent = exponentText === undefined ? 0 : Number(exponentText)
    if (!Number.isFinite(exponent) || Math.abs(exponent) > MAX_EXPONENT) return null

    const digits = BigInt(`${intPart === '' ? '0' : intPart}${fracPart}`)
    const signed = sign === '-' ? -digits : digits
    const shift = exponent - fracPart.length
    return shift >= 0
      ? Fraction.create(signed * pow10(shift), 1n)
      : Fraction.create(signed, pow10(-shift))
  }

  isZero(): boolean {
    return this.num === 0n
  }

  isOne(): boolean {
    return this.num === 1n && this.den === 1n
  }

  isInteger(): boolean {
    return this.den === 1n
  }

  isNegative(): boolean {
    return this.num < 0n
  }

  sign(): -1 | 0 | 1 {
    return this.num === 0n ? 0 : this.num < 0n ? -1 : 1
  }

  add(other: Fraction): Fraction {
    if (this.num === 0n) return other
    if (other.num === 0n) return this
    return Fraction.create(this.num * other.den + other.num * this.den, this.den * other.den)
  }

  sub(other: Fraction): Fraction {
    return this.add(other.neg())
  }

  mul(other: Fraction): Fraction {
    if (this.num === 0n || other.num === 0n) return Fraction.ZERO
    return Fraction.create(this.num * other.num, this.den * other.den)
  }

  div(other: Fraction): Fraction {
    if (other.num === 0n) throw new FractionError('division-by-zero', 'Division by zero.')
    return Fraction.create(this.num * other.den, this.den * other.num)
  }

  neg(): Fraction {
    return this.num === 0n ? this : new Fraction(-this.num, this.den)
  }

  abs(): Fraction {
    return this.num < 0n ? this.neg() : this
  }

  /** Multiplicative inverse. Throws for zero. */
  inv(): Fraction {
    if (this.num === 0n) throw new FractionError('division-by-zero', 'Zero has no reciprocal.')
    return Fraction.create(this.den, this.num)
  }

  compare(other: Fraction): -1 | 0 | 1 {
    const difference = this.num * other.den - other.num * this.den
    return difference === 0n ? 0 : difference < 0n ? -1 : 1
  }

  equals(other: Fraction): boolean {
    return this.num === other.num && this.den === other.den
  }

  /** Exact text form: "3", "-3/4". */
  toString(): string {
    return this.den === 1n ? this.num.toString() : `${this.num}/${this.den}`
  }

  /** Safe JSON form; BigInt itself is not JSON-serialisable. */
  toJSON(): string {
    return this.toString()
  }

  /** Floating-point approximation for display and plotting only. */
  toNumber(): number {
    return Number(this.num) / Number(this.den)
  }
}
