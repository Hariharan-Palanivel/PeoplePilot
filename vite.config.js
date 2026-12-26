const proxy = { "/api": "http://127.0.0.1:8000" }
export default {
  server: {
    proxy,
    fs: { deny: [".env", ".env.*", "**/*.{pem,crt,key,py,pyc}", "**/*.db*", "**/.git/**", "**/.venv/**"] }
  },
  preview: { proxy }
}
