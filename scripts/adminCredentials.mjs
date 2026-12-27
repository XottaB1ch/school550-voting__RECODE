import { randomBytes } from "node:crypto"
import { createRequire } from "node:module"
import { createInterface } from "node:readline/promises"
import { Writable } from "node:stream"

const requireBackend = createRequire(new URL("../backend/package.json", import.meta.url))
const bcrypt = requireBackend("bcryptjs")

async function readPassword() {
    if (!process.stdin.isTTY) throw new Error("Запустите команду в интерактивном терминале.")

    // Readline обрабатывает клавиши, но не выводит введённые символы.
    const silent = new Writable({
        write(_chunk, _encoding, done) {
            done()
        }
    })
    const terminal = createInterface({ input: process.stdin, output: silent, terminal: true, historySize: 0 })
    terminal.on("SIGINT", () => {
        process.exitCode = 130
        terminal.close()
    })
    try {
        while (true) {
            process.stderr.write("Пароль администратора: ")
            const password = await terminal.question("")
            if (!password || bcrypt.truncates(password)) {
                console.error("\nВведите непустой пароль длиной до 72 байт в UTF-8.")
                continue
            }
            process.stderr.write("\nПовторите пароль: ")
            if (password === (await terminal.question(""))) return password
            console.error("\nПароли не совпадают. Попробуйте ещё раз.")
        }
    } finally {
        terminal.close()
        process.stderr.write("\n")
    }
}

const password = await readPassword()
console.log("ADMIN_PASSWORD_HASH=" + (await bcrypt.hash(password, 12)))
console.log("JWT_SECRET=" + randomBytes(32).toString("hex"))
