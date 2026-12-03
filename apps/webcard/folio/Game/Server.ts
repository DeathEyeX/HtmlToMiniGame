import { folioStorage as localStorage, folioDocument as document } from '../host/Environment.js'
import msgpack from 'msgpack-lite'
import { v4 as uuidv4 } from 'uuid'
import { Events } from './Events.js'
import type { Game } from './Game.js'

export class Server
{
    private uuid?: string
    declare connected: boolean
    declare initData: any
    declare events: Events
    declare socket: WebSocket

    constructor(private readonly game: Game)
    {
        this.connected = false
        this.initData = null
        this.events = new Events()
        document.documentElement.classList.add('is-server-offline')
    }

    start()
    {
        const url = import.meta.env.VITE_SERVER_URL
        if(!url)
            return

        // 只有联机消息使用 UUID。离线微信宿主无需提供 Web Crypto。
        this.uuid = localStorage.getItem('uuid') || undefined
        if(!this.uuid)
        {
            this.uuid = uuidv4()
            localStorage.setItem('uuid', this.uuid)
        }

        this.connect(url)
        setInterval(() =>
        {
            if(!this.connected)
                this.connect(url)
        }, 2000)
    }

    private connect(url: string)
    {
        this.socket = new WebSocket(url)
        this.socket.binaryType = 'arraybuffer'

        this.socket.addEventListener('open', () =>
        {
            this.connected = true
            document.documentElement.classList.remove('is-server-offline')
            document.documentElement.classList.add('is-server-online')
            this.events.trigger('connected')

            // On message
            this.socket.addEventListener('message', (message: any) =>
            {
                this.onReceive(message)
            })

            // Notification (only if been running for a while)
            if(this.game.ticker.elapsed > 10)
            {
                const html = /* html */`
                    <div class="top">
                        <div class="title">Server connected</div>
                    </div>
                `

                this.game.notifications.show(
                    html,
                    'server-connected',
                    8,
                    null,
                    'server-connected'
                )
            }

            // On close
            this.socket.addEventListener('close', () =>
            {
                document.documentElement.classList.add('is-server-offline')
                document.documentElement.classList.remove('is-server-online')
                this.connected = false

                // Notification
                const html = /* html */`
                    <div class="top">
                        <div class="title">Server disconnected</div>
                    </div>
                `

                this.game.notifications.show(
                    html,
                    'server-disconnected',
                    8,
                    null,
                    'server-disconnected'
                )
                
                this.events.trigger('disconnected')
            })
        })
    }

    onReceive(message: any)
    {
        const data = this.decode(message.data)
    
    
        if(this.initData === null)
            this.initData = data

        this.events.trigger('message', [ data ])
    }

    send(message: any)
    {
        if(!this.connected || !this.uuid)
            return false

        this.socket.send(this.encode({ uuid: this.uuid, ...message }))
    }

    decode(data: any)
    {
        return msgpack.decode(new Uint8Array(data))
    }

    encode(data: any)
    {
        return msgpack.encode(data)
    }
}
