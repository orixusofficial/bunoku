import { Component, type ReactNode } from 'react'

export function Unavailable() {
  return <p className="webgl-message" role="status">The 3D preview needs WebGL. Try a browser with hardware acceleration enabled.</p>
}

export class CanvasBoundary extends Component<{ children: ReactNode; decorative?: boolean }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? (this.props.decorative ? null : <Unavailable />) : this.props.children
  }
}
