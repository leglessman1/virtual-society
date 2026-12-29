import type { ClientMessage, ServerMessage } from "../../shared/types";

export class Net {
  private socket: WebSocket | null = null;
  onMessage: ((msg: ServerMessage) => void) | null = null;
  onClose: (() => void) | null = null;

  connect(): Promise<void> {
    this.close();
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const url = `${proto}://${location.host}/ws`;
    this.socket = new WebSocket(url);
    return new Promise((resolve, reject) => {
      if (!this.socket) return reject(new Error("No socket"));
      this.socket.addEventListener("open", () => resolve());
      this.socket.addEventListener("error", () => reject(new Error("Could not reach town server.")));
      this.socket.addEventListener("message", (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as ServerMessage;
          this.onMessage?.(msg);
        } catch {
          // ignore malformed frames
        }
      });
      this.socket.addEventListener("close", () => this.onClose?.());
    });
  }

  send(msg: ClientMessage): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(msg));
    }
  }

  close(): void {
    if (!this.socket) return;
    this.socket.close();
    this.socket = null;
  }
}
