// Jest setup file - CommonJS format for compatibility
const { TextEncoder, TextDecoder } = require('util');

// Provide TextEncoder/TextDecoder globally (needed for supertest, etc.)
if (typeof globalThis.TextEncoder === 'undefined') {
  globalThis.TextEncoder = TextEncoder;
}
if (typeof globalThis.TextDecoder === 'undefined') {
  globalThis.TextDecoder = TextDecoder;
}

// jsdom-specific setup
if (typeof window !== 'undefined') {
  require('@testing-library/jest-dom');

  // Mock window.matchMedia
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation(function (query) {
      return {
        matches: false,
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      };
    }),
  });

  // Mock ResizeObserver
  window.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  // Mock SVG methods
  if (typeof SVGElement !== 'undefined' && !SVGElement.prototype.getBBox) {
    SVGElement.prototype.getBBox = function () {
      return { x: 0, y: 0, width: 100, height: 50 };
    };
  }
}

// Suppress React act warnings
const originalError = console.error;
console.error = function (...args) {
  if (typeof args[0] === 'string' && args[0].includes('act(')) return;
  originalError.call(console, ...args);
};

// Performance measurement utility for performance tests
globalThis.measurePerformance = function (fn, label) {
  const start = performance.now();
  const result = fn();
  const duration = performance.now() - start;
  return { result, duration };
};
