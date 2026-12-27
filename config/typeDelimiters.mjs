// Prettier печатает разделитель только в однострочном варианте типа.
export function withTypeCommas(printer, doc) {
    return {
        ...printer,
        print(path, ...args) {
            const result = printer.print(path, ...args)
            if (!["TSTypeLiteral", "TSInterfaceBody"].includes(path.node.type)) return result
            return doc.utils.mapDoc(result, (part) =>
                part.type === "if-break" && part.flatContents === ";" && part.breakContents === ""
                    ? { ...part, flatContents: "," }
                    : part
            )
        }
    }
}
