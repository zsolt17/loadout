import { Component } from 'react'
import type { ReactNode } from 'react'
import { describeLoadError } from '../engine/load-error'
import { ErrorNotice } from './components'

// An installed app has no reload button, so a render crash must offer one.
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown; failed: boolean }> {
  state = { error: null as unknown, failed: false }

  static getDerivedStateFromError(error: unknown) {
    return { error, failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <ErrorNotice error={describeLoadError(this.state.error, true)} onRetry={() => window.location.reload()} />
  }
}
