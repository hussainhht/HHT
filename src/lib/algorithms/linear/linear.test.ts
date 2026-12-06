import { describe, expect, it } from 'vitest'
import { determinant, Fraction, FractionError, parseMatrix, rrefSteps, type Step } from './index'

function strings(matrix: Fraction[][]): string[][] {
  return matrix.map((row) => row.map((value) => value.toString()))
}

function applyStep(matrix: Fraction[][], step: Step): Fraction[][] {
  const next = matrix.map((row) => row.slice())

  if (step.op === 'swap') {
    const rowA = step.rows[0]!
    const rowB = step.rows[1]!
    const held = next[rowA]!
    next[rowA] = next[rowB]!
    next[rowB] = held
    return next
  }

  if (step.op === 'scale') {
    const row = step.rows[0]!
    next[row] = next[row]!.map((value) => value.mul(step.factor!))
    return next
  }

  const target = step.rows[0]!
  const source = step.rows[1]!
  const sourceRow = next[source]!
  next[target] = next[target]!.map((value, column) => value.add(step.factor!.mul(sourceRow[column]!)))
  return next
}

/** Replays the trace independently: each snapshot must follow from the previous one. */
function expectReplay(input: Fraction[][], steps: Step[], result: Fraction[][]): void {
  let current = input.map((row) => row.slice())
  for (const step of steps) {
    current = applyStep(current, step)
    expect(strings(current)).toEqual(strings(step.matrix))
  }
  expect(strings(current)).toEqual(strings(result))
}

describe('Fraction', () => {
  it('normalises sign and lowest terms', () => {
    expect(Fraction.from('6/-8').toString()).toBe('-3/4')
    expect(Fraction.from('-6/8').toString()).toBe('-3/4')
    expect(Fraction.from('10/5').toString()).toBe('2')
    expect(Fraction.from('0/-9').toString()).toBe('0')
    expect(Fraction.from('0/-9').isZero()).toBe(true)
  })

  it('parses integers, fractions, decimals and whitespace', () => {
    const cases: Array<[string, string]> = [
      ['3', '3'],
      ['-3', '-3'],
      ['+4', '4'],
      ['0.125', '1/8'],
      [' 2 / -6 ', '-1/3'],
      ['-.5', '-1/2'],
      ['1.5/2', '3/4'],
      ['1e-3', '1/1000'],
      ['−4', '-4'],
    ]
    for (const [input, expected] of cases) {
      expect(Fraction.from(input).toString(), input).toBe(expected)
    }
    expect(Fraction.from(0.125).toString()).toBe('1/8')
  })

  it('rejects malformed input and zero denominators with a typed error', () => {
    const cases: Array<[string, string]> = [
      ['', 'invalid'],
      ['   ', 'invalid'],
      ['abc', 'invalid'],
      ['1//2', 'invalid'],
      ['1/2/3', 'invalid'],
      ['1,5', 'invalid'],
      ['3.4.5', 'invalid'],
      ['1e999', 'invalid'],
      ['1/0', 'zero-denominator'],
      ['2/0.0', 'zero-denominator'],
    ]

    for (const [input, code] of cases) {
      const parse = () => Fraction.from(input)
      expect(parse, input).toThrow(FractionError)
      try {
        parse()
      } catch (error) {
        expect(error).toBeInstanceOf(FractionError)
        expect((error as FractionError).code, input).toBe(code)
      }
    }

    expect(() => Fraction.from(Number.NaN)).toThrow(FractionError)
    expect(() => Fraction.from(Number.POSITIVE_INFINITY)).toThrow(FractionError)
  })

  it('adds, subtracts, multiplies and divides exactly', () => {
    expect(Fraction.from('1/3').add(Fraction.from('1/6')).toString()).toBe('1/2')
    expect(Fraction.from('1/3').sub(Fraction.from('1/2')).toString()).toBe('-1/6')
    expect(Fraction.from('2/3').mul(Fraction.from('9/4')).toString()).toBe('3/2')
    expect(Fraction.from('2/3').div(Fraction.from('4/9')).toString()).toBe('3/2')
    expect(Fraction.from('0.1').add(Fraction.from('0.2')).equals(Fraction.from('0.3'))).toBe(true)
    expect(Fraction.from('1/3').add(Fraction.from('2/3')).toString()).toBe('1')
  })

  it('negates and inverts without mutating', () => {
    const value = Fraction.from('-3/4')
    expect(value.neg().toString()).toBe('3/4')
    expect(value.abs().toString()).toBe('3/4')
    expect(value.inv().toString()).toBe('-4/3')
    expect(Fraction.from('2').inv().toString()).toBe('1/2')
    expect(value.toString()).toBe('-3/4')
    expect(Object.isFrozen(value)).toBe(true)
    expect(() => Fraction.from('0').inv()).toThrow(FractionError)
    expect(() => Fraction.from('1/2').div(Fraction.ZERO)).toThrow(FractionError)
  })

  it('compares values and detects zero', () => {
    expect(Fraction.from('1/3').compare(Fraction.from('0.3'))).toBe(1)
    expect(Fraction.from('-2').compare(Fraction.from('-1/2'))).toBe(-1)
    expect(Fraction.from('2/4').compare(Fraction.from('1/2'))).toBe(0)
    expect(Fraction.from('2/4').equals(Fraction.from('1/2'))).toBe(true)
    expect(Fraction.from('1/2').isZero()).toBe(false)
    expect(Fraction.from('0').isZero()).toBe(true)
    expect(Fraction.from('1/2').sign()).toBe(1)
    expect(Fraction.from('-1/2').sign()).toBe(-1)
    expect(Fraction.from('0').sign()).toBe(0)
  })

  it('serialises as a string and approximates to a number', () => {
    expect(JSON.stringify({ x: Fraction.from('-13/7') })).toBe('{"x":"-13/7"}')
    expect(Fraction.from('3/4').toNumber()).toBeCloseTo(0.75, 12)
  })
})

describe('rrefSteps', () => {
  it('solves a unique 3×3 system with the original pivot strategy', () => {
    const system = parseMatrix('2 1 -1 8\n-3 -1 2 -11\n-2 1 2 -3')
    const out = rrefSteps(system, { augmented: true })

    expect(strings(out.result)).toEqual([
      ['1', '0', '0', '2'],
      ['0', '1', '0', '3'],
      ['0', '0', '1', '-1'],
    ])
    expect(out.rank).toBe(3)
    expect(out.pivotColumns).toEqual([0, 1, 2])
    expect(out.solution?.kind).toBe('unique')
    expect(out.solution?.values?.map(String)).toEqual(['2', '3', '-1'])
    expectReplay(system, out.steps, out.result)
  })

  it('classifies a dependent system as infinite and reports free variables', () => {
    const system = parseMatrix('1 2 3 6\n2 4 6 12\n1 1 1 3')
    const out = rrefSteps(system, { augmented: true })

    expect(strings(out.result)).toEqual([
      ['1', '0', '-1', '0'],
      ['0', '1', '2', '3'],
      ['0', '0', '0', '0'],
    ])
    expect(out.rank).toBe(2)
    expect(out.solution?.kind).toBe('infinite')
    expect(out.solution?.freeVariables).toEqual([2])
    // Particular solution: free variables set to 0, as in lib/math/solve.ts:74-78.
    expect(out.solution?.values?.map(String)).toEqual(['0', '3', '0'])
    expectReplay(system, out.steps, out.result)
  })

  it('detects an inconsistent system and names no values', () => {
    const system = parseMatrix('1 2 3 4\n2 4 6 9\n1 1 1 2')
    const out = rrefSteps(system, { augmented: true })

    expect(out.solution?.kind).toBe('none')
    expect(out.solution?.values).toBeUndefined()
    expect(out.rank).toBeLessThan(system.length)
    expect(strings(out.result).at(-1)).toEqual(['0', '0', '0', '1'])
    expectReplay(system, out.steps, out.result)
  })

  it('handles identity, zero and non-augmented matrices', () => {
    const identity = parseMatrix('1 0 0\n0 1 0\n0 0 1')
    const identityResult = rrefSteps(identity)
    expect(identityResult.steps).toHaveLength(0)
    expect(identityResult.rank).toBe(3)
    expect(identityResult.pivotColumns).toEqual([0, 1, 2])
    expect(identityResult.solution).toBeUndefined()
    expect('solution' in identityResult).toBe(false)

    const zero = rrefSteps(parseMatrix('0 0\n0 0'))
    expect(zero.steps).toHaveLength(0)
    expect(zero.rank).toBe(0)
    expect(zero.pivotColumns).toEqual([])

    const square = rrefSteps(parseMatrix('1 2\n3 4'))
    expect(square.solution).toBeUndefined()
  })

  it('reduces a 3×4 system with fractional pivots exactly', () => {
    const system = parseMatrix('2 1 0 3\n1 3 1 5\n0 1 2 4')
    const out = rrefSteps(system, { augmented: true })

    expect(strings(out.result)).toEqual([
      ['1', '0', '0', '9/8'],
      ['0', '1', '0', '3/4'],
      ['0', '0', '1', '13/8'],
    ])
    expect(out.solution?.kind).toBe('unique')
    expect(out.solution?.values?.map(String)).toEqual(['9/8', '3/4', '13/8'])
    expect(out.steps.filter((step) => step.op === 'scale').map((step) => step.factor?.toString())).toEqual([
      '1/2',
      '2/5',
      '5/8',
    ])
    expectReplay(system, out.steps, out.result)
  })

  it('keeps every snapshot consistent with its operation', () => {
    const systems = [
      parseMatrix('2 1 -1 8\n-3 -1 2 -11\n-2 1 2 -3'),
      parseMatrix('2 1 0 3\n1 3 1 5\n0 1 2 4'),
      parseMatrix('1 2 3 4\n2 4 6 9\n1 1 1 2'),
    ]

    for (const system of systems) {
      const out = rrefSteps(system, { augmented: true })
      expectReplay(system, out.steps, out.result)

      for (const step of out.steps) {
        expect(step.description.length).toBeGreaterThan(10)
        expect(step.pivot[0]).toBeGreaterThanOrEqual(0)
        expect(step.pivot[1]).toBeGreaterThanOrEqual(0)
        if (step.op === 'swap') {
          expect(step.factor).toBeUndefined()
          expect(step.rows).toHaveLength(2)
        } else {
          expect(step.factor).toBeInstanceOf(Fraction)
        }
        if (step.op === 'eliminate') {
          const target = step.rows[0]!
          const source = step.rows[1]!
          expect(target).not.toBe(source)
        }
      }
    }
  })

  it('describes operations in the original wording', () => {
    const out = rrefSteps(parseMatrix('1 2 5\n3 -1 4'), { augmented: true })
    const elimination = out.steps.find((step) => step.op === 'eliminate')
    expect(elimination).toBeDefined()
    expect(elimination?.description).toContain('R2 ← R2 − 3R1')
    expect(elimination?.description).toContain('3 − 3·1 = 0')
    expect(elimination?.description).toContain('Eliminate x1 from R2')

    const scaled = rrefSteps(parseMatrix('2 4\n1 3'))
    expect(scaled.steps[0]?.description).toContain('R1 ← (1/2)R1')
  })

  it('does not modify its input or share snapshot rows with it', () => {
    const input = parseMatrix('2 1 -1 8\n-3 -1 2 -11\n-2 1 2 -3')
    const before = strings(input)
    const out = rrefSteps(input, { augmented: true })

    expect(strings(input)).toEqual(before)
    expect(out.result).not.toBe(input)
    expect(out.result[0]).not.toBe(input[0])
    expect(strings(out.steps[0]!.matrix)).not.toEqual(strings(out.result))
    expect(strings(out.steps.at(-1)!.matrix)).toEqual(strings(out.result))
  })
})

describe('determinant', () => {
  it('computes 2×2 and 3×3 determinants exactly', () => {
    expect(determinant(parseMatrix('1 2\n3 4')).toString()).toBe('-2')
    expect(determinant(parseMatrix('2 1 3\n0 4 -1\n5 2 0')).toString()).toBe('-61')
    expect(determinant(parseMatrix('1/2 1/3\n1/4 1/5')).toString()).toBe('1/60')
  })

  it('handles identity, row swaps and singular matrices', () => {
    expect(determinant(parseMatrix('1 0 0\n0 1 0\n0 0 1')).toString()).toBe('1')
    expect(determinant(parseMatrix('0 1\n1 0')).toString()).toBe('-1')
    expect(determinant(parseMatrix('1 2\n2 4')).toString()).toBe('0')
    expect(determinant(parseMatrix('1 2 3\n2 4 6\n1 1 1')).toString()).toBe('0')
  })

  it('rejects non-square input and does not mutate it', () => {
    expect(() => determinant(parseMatrix('1 2 3\n4 5 6'))).toThrow(RangeError)

    const input = parseMatrix('2 1 3\n0 4 -1\n5 2 0')
    const before = strings(input)
    determinant(input)
    expect(strings(input)).toEqual(before)
  })
})

describe('parseMatrix', () => {
  it('splits rows by newline and cells by spaces, tabs or commas', () => {
    const matrix = parseMatrix('1 2 3\n4,5,6\n\n 7\t-8 9 ')
    expect(strings(matrix)).toEqual([
      ['1', '2', '3'],
      ['4', '5', '6'],
      ['7', '-8', '9'],
    ])
  })

  it('reports malformed cells with row and column context', () => {
    expect(() => parseMatrix('1 2\n3 x')).toThrow(FractionError)
    expect(() => parseMatrix('1 2\n3 x')).toThrow(/Row 2, column 2/)
    expect(() => parseMatrix('1 2\n3 1/0')).toThrow(/Row 2, column 2/)
  })

  it('rejects ragged input and empty text', () => {
    expect(() => parseMatrix('1 2\n3')).toThrow(/Row 2 has 1 entries/)
    expect(() => parseMatrix('  \n ')).toThrow(FractionError)
  })
})
