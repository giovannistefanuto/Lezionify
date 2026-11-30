import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Artifact directories can contain historical checkouts with their own tests
    // and fixed loopback ports. Run every current unit test exactly once.
    include: ['tests/unit/**/*.test.ts']
  }
})
