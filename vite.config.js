import {readFileSync} from "node:fs"

const proxy = { "/api": "http://127.0.0.1:8000" }
export default ({mode, command, isPreview}) => {
  const demo = (command === "build" || isPreview === true) && mode !== "local-api"
  return {
    define: { __DEMO__: JSON.stringify(demo) },
    base: demo ? "/PeoplePilot/" : "/",
    publicDir: false,
    build: demo ? {outDir:"docs", emptyOutDir:false, modulePreload:false} : {},
    plugins: demo ? [{
      name:"static-demo",
      transformIndexHtml(html) {
        return html.replace("<head>", `<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'">`)
      },
      generateBundle() {
        const modules = [...this.getModuleIds()]
        const notices = ["react","react-dom","scheduler","lucide-react"].map(name=>{
          const marker = "/node_modules/"+name+"/"
          const id = modules.find(path=>!path.startsWith("\0") && path.includes(marker))
          if (!id) this.error("Missing license path for "+name)
          const dir = id.slice(0,id.lastIndexOf(marker)+marker.length)
          return name+"\n"+readFileSync(dir+"LICENSE","utf8")
        })
        this.emitFile({type:"asset",fileName:"licenses.txt",source:notices.join("\n\n")})
        this.emitFile({type:"asset",fileName:".nojekyll",source:""})
      }
    }] : [],
    server: {
      proxy,
      fs: { deny: [".env", ".env.*", "**/*.{pem,crt,key,py,pyc}", "**/*.db*", "**/.git/**", "**/.venv/**"] }
    },
    preview: { proxy: mode==="local-api" ? proxy : {} }
  }
}
