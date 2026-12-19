import React, { Component, ReactNode } from 'react'
import ReactMarkdown, { Options } from 'react-markdown'

interface MarkdownBoundaryProps {
  children: ReactNode
  markdownContent: string
  fallbackClassName?: string
}

interface MarkdownBoundaryState {
  hasError: boolean
}

class MarkdownErrorBoundary extends Component<MarkdownBoundaryProps, MarkdownBoundaryState> {
  constructor(props: MarkdownBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): MarkdownBoundaryState {
    return { hasError: true }
  }

  componentDidUpdate(prevProps: MarkdownBoundaryProps) {
    // Si el contenido cambia (por ejemplo, llega un nuevo chunk durante streaming),
    // reintentamos renderizar el Markdown.
    if (this.state.hasError && prevProps.markdownContent !== this.props.markdownContent) {
      this.setState({ hasError: false })
    }
  }

  componentDidCatch(error: Error) {
    console.warn('[SafeMarkdown] Error al renderizar Markdown, usando fallback de texto plano:', error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className={this.props.fallbackClassName || 'whitespace-pre-wrap break-words leading-relaxed'}>
          {this.props.markdownContent}
        </div>
      )
    }
    return this.props.children
  }
}

export type SafeMarkdownProps = Options & {
  fallbackClassName?: string
}

export function SafeMarkdown({ fallbackClassName, children, ...props }: SafeMarkdownProps) {
  const content = typeof children === 'string' ? children : ''

  return (
    <MarkdownErrorBoundary markdownContent={content} fallbackClassName={fallbackClassName}>
      <ReactMarkdown {...props}>{children}</ReactMarkdown>
    </MarkdownErrorBoundary>
  )
}
