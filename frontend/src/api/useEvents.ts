import { useEffect, useEffectEvent, useState } from "react"
import { BASE_URL } from "./client"

export function useEvents(onChange: (event: string) => void) {
    const [online, setOnline] = useState(false)
    const change = useEffectEvent(onChange)
    useEffect(() => {
        if (!window.EventSource) return
        let source: EventSource
        let timer: number
        function retry() {
            source.close()
            clearTimeout(timer)
            setOnline(false)
            timer = window.setTimeout(connect, 3000)
        }
        function connect() {
            source = new EventSource(BASE_URL + "/events")
            timer = window.setTimeout(retry, 10000)
            source.onmessage = (event) => {
                clearTimeout(timer)
                // A proxy can hold a dead connection open. Allow two missed heartbeats.
                timer = window.setTimeout(retry, 35000)
                setOnline(true)
                if (event.data !== "ping") change(event.data)
            }
            source.onerror = retry
        }
        connect()
        return () => {
            clearTimeout(timer)
            source.close()
        }
    }, [])
    return online
}
