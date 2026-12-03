/**
 * Plugin MDAST seguro para convertir etiquetas explícitas de salto de línea
 * (`<br>`, `<br/>`, `<br />`) dentro de tablas y bloques Markdown generados
 * para MINEDU CNEB en nodos `break` nativos, sin habilitar HTML crudo (cero XSS).
 */
export function remarkHtmlBreaks() {
  const BR_EXACT_RE = /^<br\s*\/?>$/i
  const BR_INLINE_RE = /<br\s*\/?>/gi

  const transformNode = (node: any) => {
    if (!node || !Array.isArray(node.children)) return

    const nextChildren: any[] = []
    for (const child of node.children) {
      if (child?.type === 'html' && typeof child.value === 'string' && BR_EXACT_RE.test(child.value.trim())) {
        nextChildren.push({ type: 'break' })
        continue
      }

      if (child?.type === 'text' && typeof child.value === 'string' && BR_INLINE_RE.test(child.value)) {
        BR_INLINE_RE.lastIndex = 0
        const parts = child.value.split(BR_INLINE_RE)
        parts.forEach((part: string, idx: number) => {
          if (part.length > 0) {
            nextChildren.push({ type: 'text', value: part })
          }
          if (idx < parts.length - 1) {
            nextChildren.push({ type: 'break' })
          }
        })
        continue
      }

      transformNode(child)
      nextChildren.push(child)
    }

    node.children = nextChildren
  }

  return (tree: any) => {
    transformNode(tree)
  }
}

/**
 * Copia texto al portapapeles usando Clipboard API cuando está permitida y
 * fallback compatible (`textarea` + `execCommand`) en contextos restringidos.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fallback abajo para navegadores o contextos con Clipboard API restringida
  }

  try {
    if (typeof document === 'undefined') return false
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    ta.style.top = '0'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.focus()
    ta.select()
    ta.setSelectionRange(0, text.length)
    const copied = document.execCommand('copy')
    document.body.removeChild(ta)
    return copied
  } catch {
    return false
  }
}

