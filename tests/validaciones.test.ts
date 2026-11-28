import { describe, expect, it } from 'vitest'
import { deLaHora, dinero, dineroConSigno, dineroEje, fechaValida, hoyEnBar, redondear } from '../src/bar/lib/formato'
import { leerMonto, validarClaveBar, validarFecha, validarTexto } from '../src/bar/lib/validaciones'

describe('leerMonto', () => {
  it('acepta punto o coma como decimal', () => {
    expect(leerMonto('12.50')).toEqual({ ok: true, valor: 12.5 })
    expect(leerMonto('12,5')).toEqual({ ok: true, valor: 12.5 })
    expect(leerMonto('$ 45.90')).toEqual({ ok: true, valor: 45.9 })
  })

  it('entiende separador de miles cuando hay los dos separadores', () => {
    expect(leerMonto('1,234.50')).toEqual({ ok: true, valor: 1234.5 })
    expect(leerMonto('1.234,50')).toEqual({ ok: true, valor: 1234.5 })
  })

  it('rechaza vacío, cero, negativos, letras y más de 2 decimales', () => {
    expect(leerMonto('').ok).toBe(false)
    expect(leerMonto('0').ok).toBe(false)
    expect(leerMonto('-5').ok).toBe(false)
    expect(leerMonto('abc').ok).toBe(false)
    expect(leerMonto('12.345').ok).toBe(false)
  })

  it('tope de $2,000 con aviso de punto decimal (spec)', () => {
    expect(leerMonto('2000')).toEqual({ ok: true, valor: 2000 })
    const r = leerMonto('2590')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/punto decimal/)
  })

  it('casos límite: $2,000.01, "1,234" (¿miles o decimal?), ".5" y vacíos con espacios', () => {
    expect(leerMonto('2000.01').ok).toBe(false)
    expect(leerMonto('2000.00')).toEqual({ ok: true, valor: 2000 })
    expect(leerMonto('1,234').ok).toBe(false) // con una sola coma es decimal: 3 decimales no vale
    expect(leerMonto('1,23')).toEqual({ ok: true, valor: 1.23 })
    expect(leerMonto('.5').ok).toBe(false)
    expect(leerMonto('0.5')).toEqual({ ok: true, valor: 0.5 })
    expect(leerMonto('   ').ok).toBe(false)
    expect(leerMonto('1e3').ok).toBe(false)
    expect(leerMonto('12.5.3').ok).toBe(false)
    expect(leerMonto('0.00', { permitirCero: true })).toEqual({ ok: true, valor: 0 })
  })

  it('redondeo a centavos, mitad hacia arriba (82.675 se guarda como 82.68)', () => {
    expect(redondear(82.675)).toBe(82.68)
    expect(redondear(1.005)).toBe(1.01)
    expect(redondear(-82.675)).toBe(-82.68)
    expect(redondear(-0.004)).toBe(0)
    expect(Object.is(redondear(-0.004), 0)).toBe(true) // sin -0
  })

  it('el cierre de caja admite cero y montos mayores', () => {
    expect(leerMonto('0', { permitirCero: true, maximo: 100000 })).toEqual({ ok: true, valor: 0 })
    expect(leerMonto('2500', { permitirCero: true, maximo: 100000 })).toEqual({ ok: true, valor: 2500 })
  })
})

describe('validaciones', () => {
  it('fecha obligatoria y no futura', () => {
    expect(validarFecha('', '2026-10-27')).not.toBeNull()
    expect(validarFecha('2026-10-28', '2026-10-27')).not.toBeNull()
    expect(validarFecha('2026-10-27', '2026-10-27')).toBeNull()
    expect(validarFecha('2026-02-01', '2026-10-27')).toBeNull()
  })

  it('fecha que no existe o es demasiado antigua', () => {
    expect(validarFecha('2026-02-31', '2026-10-27')).not.toBeNull()
    expect(validarFecha('0202-01-01', '2026-10-27')).not.toBeNull()
    expect(validarFecha('2025-12-31', '2026-10-27')).not.toBeNull() // antes del piso fijo
    expect(validarFecha('2026-01-01', '2026-10-27')).toBeNull()
    expect(validarFecha('2028-02-29', '2030-01-01')).toBeNull() // bisiesto
    expect(validarFecha('2026-02-29', '2026-10-27')).not.toBeNull()
    expect(fechaValida('2026-01-01')).toBe(true)
    expect(fechaValida('2025-12-31')).toBe(false)
    expect(fechaValida('2026-13-01')).toBe(false)
  })

  it('clave del bar de 4 números', () => {
    expect(validarClaveBar('1234')).toBeNull()
    expect(validarClaveBar('123')).not.toBeNull()
    expect(validarClaveBar('12a4')).not.toBeNull()
  })

  it('texto obligatorio solo cuando se pide', () => {
    expect(validarTexto('  ', true, 'falta')).toBe('falta')
    expect(validarTexto('', false, 'falta')).toBeNull()
    expect(validarTexto('x'.repeat(501), false, '')).not.toBeNull()
  })
})

describe('formato', () => {
  it('dinero en USD con punto decimal', () => {
    expect(dinero(1234.5)).toBe('$1,234.50')
    expect(dinero(-8)).toBe('−$8.00')
    expect(dineroEje(1500)).toBe('$1.5K')
    expect(dineroEje(250)).toBe('$250')
  })

  it('un resultado que se ve como $0.00 no lleva signo', () => {
    expect(dinero(-0.004)).toBe('$0.00')
    expect(dinero(-0)).toBe('$0.00')
    expect(dinero(-0.005)).toBe('−$0.01')
    expect(dineroConSigno(0.004)).toBe('$0.00')
    expect(dineroConSigno(0.5)).toBe('+$0.50')
    expect(dineroEje(-0.4)).toBe('$0')
    expect(dineroEje(-250)).toBe('−$250')
  })

  it('"de las 14:05" y "de la 01:05"', () => {
    expect(deLaHora(new Date('2026-10-27T19:05:00Z'))).toBe('de las 14:05') // 14:05 en Guayaquil
    expect(deLaHora(new Date('2026-10-27T06:05:00Z'))).toBe('de la 01:05')
    expect(deLaHora(new Date('2026-10-27T18:05:00Z'))).toBe('de las 13:05')
  })

  it('hoy en Ecuador (UTC−5)', () => {
    // 2026-10-28 03:00 UTC todavía es 27 de octubre en Guayaquil.
    expect(hoyEnBar(new Date('2026-10-28T03:00:00Z'))).toBe('2026-10-27')
    expect(hoyEnBar(new Date('2026-10-28T06:00:00Z'))).toBe('2026-10-28')
  })

  it('el cambio de día en Ecuador es a las 05:00 UTC, al segundo', () => {
    expect(hoyEnBar(new Date('2026-10-28T04:59:59Z'))).toBe('2026-10-27')
    expect(hoyEnBar(new Date('2026-10-28T05:00:00Z'))).toBe('2026-10-28')
    expect(hoyEnBar(new Date('2026-12-31T04:59:59Z'))).toBe('2026-12-30') // fin de año
    expect(hoyEnBar(new Date('2027-01-01T05:00:00Z'))).toBe('2027-01-01')
  })
})
