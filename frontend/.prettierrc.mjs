import { readFileSync } from "node:fs"
import { doc } from "prettier"
import { printers } from "prettier/plugins/estree"
import * as tailwind from "prettier-plugin-tailwindcss"
import { withTypeCommas } from "../config/typeDelimiters.mjs"

const base = JSON.parse(readFileSync(new URL("../.prettierrc.json", import.meta.url), "utf8"))
const estree = withTypeCommas(printers.estree, doc)

// Внутри открывающего тега шаг отступа - 2 пробела, вне его - 4.
const jsxPrinter = {
    ...estree,
    print(path, ...args) {
        const result = estree.print(path, ...args)
        if (path.node.type !== "JSXOpeningElement") return result
        const tag = doc.utils.mapDoc(result, (part) =>
            part.type === "indent" ? doc.builders.align(2, part.contents) : part
        )
        if (tag.type === "group" && path.node.attributes.length >= 3) tag.break = true
        return tag
    }
}

export default {
    ...base,
    plugins: [{ printers: { estree: jsxPrinter } }, tailwind],
    tailwindStylesheet: "./src/index.css",
    tailwindFunctions: ["cn"]
}
