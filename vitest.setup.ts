import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Mock FileReader for excel parser tests
global.FileReader = class FileReader {
  onload: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null = null
  onerror: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null = null
  result: string | ArrayBuffer | null = null
  error: DOMException | null = null
  readyState: number = 0

  readAsArrayBuffer(_blob: Blob): void {
    setTimeout(() => {
      this.readyState = 2
      this.result = new ArrayBuffer(0)
      this.onload?.(new ProgressEvent('load') as any)
    }, 0)
  }

  readAsText(_blob: Blob): void {
    setTimeout(() => {
      this.readyState = 2
      this.result = ''
      this.onload?.(new ProgressEvent('load') as any)
    }, 0)
  }

  abort(): void {
    this.readyState = 2
  }

  addEventListener(): void {}
  removeEventListener(): void {}
  dispatchEvent(): boolean { return true }
} as any

// Mock ResizeObserver
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}))

// Mock IntersectionObserver
global.IntersectionObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}))