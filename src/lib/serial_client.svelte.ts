import {
  isSlotList,
  DEFAULT_SLOTS,
  type SlotList,
} from "./types";

class LineBreakTransformer implements Transformer<string, string> {
  chunks: string;

  constructor() {
    this.chunks = "";
  }

  transform(chunk: string, controller: TransformStreamDefaultController) {
    this.chunks += chunk;
    const lines = this.chunks.split("\r\n");
    this.chunks = lines.pop() ?? "";
    lines.forEach((line) => controller.enqueue(line));
  }

  flush(controller: TransformStreamDefaultController) {
    controller.enqueue(this.chunks);
  }
}

export class SerialClient {
  ports: SerialPort[] = $state.raw([]);
  currentPort: SerialPort | null = $state.raw(null);
  message: string = $state("");
  slots: SlotList | null = $state(null);
  editingSlots: SlotList = $state(DEFAULT_SLOTS);
  edited: boolean = $state(false);
  writer: WritableStreamDefaultWriter<string> | null = null;

  closer: (() => Promise<void>) | null = null;

  async reloadPorts() {
    if (!navigator.serial) return;
    const ports = await navigator.serial.getPorts();
    this.ports = ports;
  }

  async requestPort() {
    const port = await navigator.serial.requestPort();
    this.message = JSON.stringify(port.getInfo());
    await this.openPort(port);
    await this.requestList();
    await this.reloadPorts();
  }

  async openPort(port: SerialPort) {
    if (port == this.currentPort) return;

    await this.close();

    try {
      await port.open({ baudRate: 9600 });
      this.currentPort = port;
      this.message = "port connected";
    } catch (e) {
      console.log(e);
      this.message = "failed to connect serial port";
      return;
    }

    const textDecoder = new TextDecoderStream();
    const readableStreamClosed = this.currentPort.readable.pipeTo(
      textDecoder.writable
    );
    const reader = textDecoder.readable
      .pipeThrough(new TransformStream(new LineBreakTransformer()))
      .getReader();

    (async () => {
      while (true) {
        const { value, done } = await reader.read();
        if (value) {
          this.onReceive(value);
        }
        if (done) {
          reader.releaseLock();
          break;
        }
      }
    })();

    const textEncoder = new TextEncoderStream();
    const writableStreamClosed = textEncoder.readable.pipeTo(
      this.currentPort.writable
    );
    this.writer = textEncoder.writable.getWriter();

    this.closer = async () => {
      reader.cancel();
      await readableStreamClosed.catch(() => {
        /* Ignore the error */
      });

      this.writer?.close();
      await writableStreamClosed;

      await port.close();
    };
  }

  async close() {
    if (this.currentPort == null || this.closer == null) return;
    try {
      await this.closer();
    } catch (e) {
      console.log(e);
    }
    this.currentPort = null;
    this.writer = null;
    this.slots = null;
    this.edited = false;
    this.closer = null;
  }

  async onReceive(line: string) {
    console.log("> " + line);
    if (!line.startsWith("[") && !line.startsWith("{")) {
      return;
    }
    try {
      const parsed = JSON.parse(line);
      if (isSlotList(parsed)) {
        this.slots = parsed;
      } else {
        console.log("invalid items");
        this.slots = null;
      }
    } catch (e) {
      console.log("failed to parse");
      console.log(e);
      this.slots = null;
    }
    this.edited = this.isDirty();
  }

  async send(text: string) {
    if (this.writer === null) return null;
    console.log("< " + text);
    await this.writer.write(text);
  }

  async requestList() {
    if (this.currentPort === null) return null;
    this.message = "reading list";
    await this.send("list_json\n");
  }

  loadSlotsToEditing() {
    if (this.slots) {
      const snapshot = $state.snapshot(this.slots);
      if (isSlotList(snapshot)) {
        this.editingSlots = snapshot;
        this.edited = false;
      }
    }
  }

  async saveSlotsFromEditing() {
    if (this.slots) {
      const jsonPayload = JSON.stringify(this.editingSlots);
      await this.send(`set_json ${jsonPayload}\n`);
      await delay(100);
      await this.send("list_json\n");
      // list_jsonの結果でthis.slotsが更新される
    }
  }

  updateEditing(value: string) {
    try {
      const parsed = JSON.parse(value);
      this.editingSlots = parsed;
      this.edited = this.isDirty();
    } catch { }
  }

  isDirty() {
    if (this.slots) {
      const currentJson = JSON.stringify(this.slots);
      const editingJson = JSON.stringify(this.editingSlots);
      return currentJson != editingJson;
    }
    return false;
  }
}

const delay = (msec: number) => {
  return new Promise((resolve) => setTimeout(resolve, msec));
};
