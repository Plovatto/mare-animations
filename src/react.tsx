import { useEffect, useImperativeHandle, useRef, type CSSProperties, type Ref } from 'react'
import { Mare } from './mare'
import type { MareInput, StyleName, TransitionOptions } from './options/types'

export interface MareGradientProps extends Omit<MareInput, 'style'> {
  effect?: StyleName
  className?: string
  style?: CSSProperties
  transitionOptions?: TransitionOptions
  ref?: Ref<Mare | null>
}

export function MareGradient({
  className,
  style,
  transitionOptions,
  ref,
  effect,
  ...rest
}: MareGradientProps) {
  const options: MareInput = effect === undefined ? rest : { ...rest, style: effect }
  const host = useRef<HTMLDivElement>(null)
  const instance = useRef<Mare | null>(null)
  const initial = useRef(options)
  const signature = JSON.stringify(options)
  const applied = useRef(signature)

  useImperativeHandle<Mare | null, Mare | null>(ref, () => instance.current, [])

  useEffect(() => {
    if (!host.current) return
    const mare = new Mare(host.current, initial.current)
    instance.current = mare
    return () => {
      mare.destroy()
      instance.current = null
    }
  }, [])

  useEffect(() => {
    if (signature === applied.current) return
    applied.current = signature
    instance.current?.set(JSON.parse(signature) as MareInput, transitionOptions)
  }, [signature, transitionOptions])

  return (
    <div
      ref={host}
      className={className}
      style={{ position: 'relative', overflow: 'hidden', ...style }}
    />
  )
}
