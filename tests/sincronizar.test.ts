// La cola sin internet: orden, cortes, rechazos y clave. IndexedDB falso (fake-indexeddb) y RPC simuladas.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/bar/lib/rpc', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/bar/lib/rpc')>()),
  enviarMovimientos: vi.fn(),
  enviarCierre: vi.fn(),
}))

import { ErrorDeConexion, enviarCierre, enviarMovimientos } from '../src/bar/lib/rpc'
import { baseLocal, type Envio } from '../src/bar/offline/baseLocal'
import { sincronizar } from '../src/bar/offline/sincronizar'

const enviarMov = vi.mocked(enviarMovimientos)
const enviarCie = vi.mocked(enviarCierre)
const OK = { ok: true, lote_id: 'x', insertados: 1, duplicados: 0, efectivo_en_caja: 100 } as const

function envio(id: string, creado: string, extra: Partial<Envio> = {}): Envio {
  return {
    id,
    clase: 'movimientos',
    registrado_por: 'Viviana',
    creado_en: creado,
    estado: 'pendiente',
    movimientos: [{ id_cliente: `m-${id}`, fecha: '2026-10-27', categoria_id: 1, monto: 10, descripcion: null, vendedor: 'Viviana', categoria: 'Venta bar', tipo: 'ingreso' }],
    ...extra,
  } as Envio
}

const idsEnCola = async () => (await baseLocal.envios.orderBy('creado_en').toArray()).map((e) => `${e.id}:${e.estado}`)

beforeEach(async () => {
  vi.stubGlobal('navigator', { onLine: true })
  enviarMov.mockReset()
  enviarCie.mockReset()
  await baseLocal.envios.clear()
})

describe('sincronizar la cola', () => {
  it('envía en el orden en que se registró y borra lo enviado', async () => {
    await baseLocal.envios.bulkAdd([envio('c', '2026-10-27T12:03:00Z'), envio('a', '2026-10-27T12:01:00Z'), envio('b', '2026-10-27T12:02:00Z')])
    enviarMov.mockResolvedValue({ ...OK })
    const r = await sincronizar('1234')
    expect(r).toEqual({ enviados: 3, detenido: null })
    expect(enviarMov.mock.calls.map((c) => c[3])).toEqual(['a', 'b', 'c']) // lote_id = id del envío
    expect(await idsEnCola()).toEqual([])
  })

  it('manda solo los campos del servidor (sin categoría ni tipo, que son de la pantalla)', async () => {
    await baseLocal.envios.add(envio('a', '2026-10-27T12:01:00Z'))
    enviarMov.mockResolvedValue({ ...OK })
    await sincronizar('1234')
    expect(enviarMov).toHaveBeenCalledWith('1234', 'Viviana', [{ id_cliente: 'm-a', fecha: '2026-10-27', categoria_id: 1, monto: 10, descripcion: null, vendedor: 'Viviana' }], 'a')
  })

  it('un cierre de caja va por su RPC', async () => {
    const cierre: Envio = { id: 'k', clase: 'cierre', registrado_por: 'Saidy', creado_en: '2026-10-27T23:00:00Z', estado: 'pendiente', cierre: { fecha: '2026-10-27', contado: 240, nota: 'x', esperado: 241.68 } }
    await baseLocal.envios.add(cierre)
    enviarCie.mockResolvedValue({ ok: true, duplicado: false, fecha: '2026-10-27', esperado: 241.68, diferencia: -1.68 })
    expect(await sincronizar('1234')).toEqual({ enviados: 1, detenido: null })
    expect(enviarCie).toHaveBeenCalledWith('1234', 'Saidy', { fecha: '2026-10-27', contado: 240, nota: 'x', esperado: 241.68 }, 'k')
    expect(enviarMov).not.toHaveBeenCalled()
  })

  it('si se corta la conexión a mitad, se detiene y conserva lo que falta (también el que falló)', async () => {
    await baseLocal.envios.bulkAdd([envio('a', '2026-10-27T12:01:00Z'), envio('b', '2026-10-27T12:02:00Z'), envio('c', '2026-10-27T12:03:00Z')])
    enviarMov.mockResolvedValueOnce({ ...OK }).mockRejectedValueOnce(new ErrorDeConexion('Failed to fetch'))
    const r = await sincronizar('1234')
    expect(r).toEqual({ enviados: 1, detenido: 'conexion' })
    expect(enviarMov).toHaveBeenCalledTimes(2) // no insiste con el tercero
    expect(await idsEnCola()).toEqual(['b:pendiente', 'c:pendiente'])
  })

  it('si el servidor rechaza un envío lo marca con error y sigue con los demás', async () => {
    await baseLocal.envios.bulkAdd([envio('a', '2026-10-27T12:01:00Z'), envio('b', '2026-10-27T12:02:00Z'), envio('c', '2026-10-27T12:03:00Z')])
    enviarMov
      .mockResolvedValueOnce({ ...OK })
      .mockResolvedValueOnce({ ok: false, codigo: 'transferencia_excede_caja', mensaje: 'Supera la caja.', efectivo_en_caja: 50 })
      .mockResolvedValueOnce({ ...OK })
    const r = await sincronizar('1234')
    expect(r).toEqual({ enviados: 2, detenido: null })
    const b = await baseLocal.envios.get('b')
    expect(b?.estado).toBe('error')
    expect(b?.error).toBe('Supera la caja. En caja hay $50.00.')
    expect(await idsEnCola()).toEqual(['b:error'])
  })

  it('un cierre sin la nota que pide el servidor explica lo esperado', async () => {
    const cierre: Envio = { id: 'k', clase: 'cierre', registrado_por: 'Saidy', creado_en: '2026-10-27T23:00:00Z', estado: 'pendiente', cierre: { fecha: '2026-10-27', contado: 240, nota: null, esperado: null } }
    await baseLocal.envios.add(cierre)
    enviarCie.mockResolvedValue({ ok: false, codigo: 'nota_requerida', mensaje: 'Hay diferencia.', esperado: 241.68, diferencia: -1.68 })
    await sincronizar('1234')
    expect((await baseLocal.envios.get('k'))?.error).toBe('Hay diferencia. El sistema esperaba $241.68 (diferencia −$1.68).')
  })

  it.each([
    ['clave_invalida', 'clave'],
    ['bloqueado', 'bloqueado'],
    ['clave_no_configurada', 'bloqueado'],
  ] as const)('con "%s" no borra nada y se detiene (%s)', async (codigo, detenido) => {
    await baseLocal.envios.bulkAdd([envio('a', '2026-10-27T12:01:00Z'), envio('b', '2026-10-27T12:02:00Z')])
    enviarMov.mockResolvedValue({ ok: false, codigo, mensaje: 'x' })
    const r = await sincronizar('0000')
    expect(r).toEqual({ enviados: 0, detenido, codigo, mensaje: 'x' })
    expect(enviarMov).toHaveBeenCalledTimes(1) // no sigue gastando intentos con la clave mala
    expect(await idsEnCola()).toEqual(['a:pendiente', 'b:pendiente'])
  })

  it('dos llamadas a la vez comparten una sola pasada (nada se envía dos veces)', async () => {
    await baseLocal.envios.bulkAdd([envio('a', '2026-10-27T12:01:00Z'), envio('b', '2026-10-27T12:02:00Z')])
    let liberar: () => void = () => {}
    const puerta = new Promise<void>((r) => (liberar = r))
    enviarMov.mockImplementation(async () => {
      await puerta
      return { ...OK }
    })
    const p1 = sincronizar('1234')
    const p2 = sincronizar('1234')
    expect(p2).toBe(p1)
    liberar()
    expect(await p1).toEqual({ enviados: 2, detenido: null })
    expect(enviarMov).toHaveBeenCalledTimes(2)
    // Terminada la pasada, la siguiente llamada vuelve a trabajar.
    await baseLocal.envios.add(envio('c', '2026-10-27T12:03:00Z'))
    expect((await sincronizar('1234')).enviados).toBe(1)
  })

  it('sin internet ni lo intenta', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    await baseLocal.envios.add(envio('a', '2026-10-27T12:01:00Z'))
    expect(await sincronizar('1234')).toEqual({ enviados: 0, detenido: 'conexion' })
    expect(enviarMov).not.toHaveBeenCalled()
    expect(await idsEnCola()).toEqual(['a:pendiente'])
  })

  it('un error inesperado (no de conexión) sube para que lo vea quien llama', async () => {
    await baseLocal.envios.add(envio('a', '2026-10-27T12:01:00Z'))
    enviarMov.mockRejectedValue(new TypeError('boom'))
    await expect(sincronizar('1234')).rejects.toThrow('boom')
    expect(await idsEnCola()).toEqual(['a:pendiente'])
  })
})
