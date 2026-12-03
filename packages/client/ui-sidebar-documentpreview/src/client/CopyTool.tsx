/**
 * The preview header's copy control.
 *
 * The text may be the pages already loaded or a complete read the owner starts
 * on demand, so the write is asynchronous. Success shows a check for one
 * second; a failed read or a refused clipboard write leaves the control as it
 * was, and unmounting releases the reset timer.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  IconCheckOutlineRegular, IconCopyOutlineRegular, Tooltip, writeClipboard,
} from '@deepseek-ai/dsh-client-ui-primitives'
import css from './TextPreview.module.css'

/** Inputs of {@link CopyTool}. */
export interface CopyToolProps {
  /** Idle accessible name and tooltip. */
  readonly label: string
  /** Accessible name and tooltip after an accepted clipboard write. */
  readonly copiedLabel: string
  /** Produce the text to copy; `undefined` means it could not be read. */
  readonly read: () => Promise<string | undefined>
}

/**
 * Copy the previewed file's text with local success feedback.
 * @param props - localized labels and the text producer.
 * @returns the header button.
 */
export function CopyTool({ label, copiedLabel, read }: CopyToolProps): ReactNode {
  const [copied, setCopied] = useState(false)
  const pending = useRef(false)
  const timer = useRef<number | null>(null)
  const epoch = useRef(0)
  useEffect(() => () => {
    epoch.current += 1
    pending.current = false
    if (timer.current !== null) clearTimeout(timer.current)
  }, [])
  const onCopy = useCallback(() => {
    if (copied || pending.current) return
    const current = epoch.current
    pending.current = true
    void read()
      .then(text => text === undefined ? false : writeClipboard(text))
      .catch(() => false)
      .then((ok) => {
        if (current !== epoch.current) return
        pending.current = false
        if (!ok) return
        setCopied(true)
        timer.current = window.setTimeout(() => {
          timer.current = null
          setCopied(false)
        }, 1000)
      })
  }, [copied, read])
  const shown = copied ? copiedLabel : label
  return (
    <Tooltip label={shown} side="bottom" delayMs={500}>
      <button
        type="button"
        className={css.tool}
        aria-label={shown}
        data-textpreview-tool="copy"
        onClick={onCopy}
      >
        {copied ? <IconCheckOutlineRegular /> : <IconCopyOutlineRegular />}
      </button>
    </Tooltip>
  )
}
