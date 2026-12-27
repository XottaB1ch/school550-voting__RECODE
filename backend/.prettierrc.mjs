import { readFileSync } from "node:fs"
import { doc } from "prettier"
import { printers } from "prettier/plugins/estree"
import { withTypeCommas } from "../config/typeDelimiters.mjs"

const base = JSON.parse(readFileSync(new URL("../.prettierrc.json", import.meta.url), "utf8"))

export default {
    ...base,
    plugins: [{ printers: { estree: withTypeCommas(printers.estree, doc) } }]
}
