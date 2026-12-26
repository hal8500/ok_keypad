import {
  DEFAULT_DEVICE_TYPE,
  isDeviceType,
  type DeviceType,
} from "./device_profiles";
import {
  cloneMacroCommand,
  createDefaultConfig,
  isMacroCommand,
  normalizeConfig,
  type DeviceConfig,
  type MacroCommand,
  type SlotCommand,
} from "./types";

export type SerialLogDirection = "tx" | "rx" | "system";

export type DeviceSyncState = "disconnected" | "device_mismatch" | "synced" | "diff";

export type SerialLogEntry = {
  id: number;
  timestamp: string;
  direction: SerialLogDirection;
  text: string;
};

export const MAX_SERIAL_LOGS = 200;

function formatLogTimestamp(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  const ms = String(date.getMilliseconds()).padStart(3, "0");
  return `${hh}:${mm}:${ss}.${ms}`;
}

export type ConnectedDeviceInfo = {
  deviceType: DeviceType;
  slotCount: number;
  supportsButtonAssign: boolean;
  supportsRgbLed: boolean;
  firmwareVersion?: string;
};

function isConnectedDeviceInfo(obj: unknown): obj is ConnectedDeviceInfo {
  if (typeof obj !== "object" || obj === null || Array.isArray(obj) || "slots" in obj) {
    return false;
  }
  const record = obj as Record<string, unknown>;
  return isDeviceType(record.deviceType) && typeof record.slotCount === "number";
}

class LineBreakTransformer implements Transformer<string, string> {
  chunks: string;

  constructor() {
    this.chunks = "";
  }

  transform(chunk: string, controller: TransformStreamDefaultController) {
    this.chunks += chunk;
    const lines = this.chunks.split(/\r?\n/);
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
  connectedDeviceInfo: ConnectedDeviceInfo | null = $state(null);
  deviceConfig: DeviceConfig | null = $state(null);
  activeDeviceType: DeviceType = $state(DEFAULT_DEVICE_TYPE);
  editingConfigs: Record<DeviceType, DeviceConfig> = $state({
    keypad_12: createDefaultConfig("keypad_12"),
    auto_key: createDefaultConfig("auto_key"),
  });
  edited: boolean = $state(false);
  logs: SerialLogEntry[] = $state([]);
  writer: WritableStreamDefaultWriter<string> | null = null;

  private nextLogId = 1;
  closer: (() => Promise<void>) | null = null;

  appendLog(direction: SerialLogDirection, text: string) {
    const entry: SerialLogEntry = {
      id: this.nextLogId++,
      timestamp: formatLogTimestamp(),
      direction,
      text,
    };
    const next = [...this.logs, entry];
    this.logs = next.length > MAX_SERIAL_LOGS ? next.slice(next.length - MAX_SERIAL_LOGS) : next;
  }

  clearLogs() {
    this.logs = [];
  }

  get editingConfig(): DeviceConfig {
    return this.editingConfigs[this.activeDeviceType];
  }

  set editingConfig(config: DeviceConfig) {
    this.activeDeviceType = config.deviceType;
    this.editingConfigs[config.deviceType] = config;
  }

  get deviceSyncState(): DeviceSyncState {
    if (!this.currentPort || !this.deviceConfig) {
      return "disconnected";
    }
    if (this.deviceConfig.deviceType !== this.activeDeviceType) {
      return "device_mismatch";
    }
    return this.edited ? "diff" : "synced";
  }

  async reloadPorts() {
    if (!navigator.serial) return;
    const ports = await navigator.serial.getPorts();
    this.ports = ports;
  }

  async requestPort() {
    const port = await navigator.serial.requestPort();
    this.message = JSON.stringify(port.getInfo());
    await this.openPort(port);
    await this.requestDeviceInfo();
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
      this.appendLog("system", "シリアルポートに接続しました (9600 bps)");
    } catch (e) {
      console.log(e);
      this.message = "failed to connect serial port";
      this.appendLog("system", "シリアルポートへの接続に失敗しました");
      return;
    }

    const readable = this.currentPort.readable;
    const writable = this.currentPort.writable;
    if (!readable || !writable) {
      await port.close().catch(() => {});
      this.currentPort = null;
      this.message = "serial port streams unavailable";
      return;
    }

    const textDecoder = new TextDecoderStream();
    const readableStreamClosed = readable.pipeTo(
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
      writable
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
    this.connectedDeviceInfo = null;
    this.deviceConfig = null;
    this.edited = false;
    this.closer = null;
    this.appendLog("system", "シリアルポートを切断しました");
  }

  async onReceive(line: string) {
    console.log("> " + line);
    this.appendLog("rx", line);
    if (!line.startsWith("[") && !line.startsWith("{")) {
      if (!line.startsWith("command >")) {
        this.message = line;
      }
      return;
    }
    try {
      const parsed = JSON.parse(line);
      if (isConnectedDeviceInfo(parsed)) {
        this.connectedDeviceInfo = parsed;
        this.activeDeviceType = parsed.deviceType;
        if (this.deviceConfig) {
          this.deviceConfig = {
            ...this.deviceConfig,
            deviceType: parsed.deviceType,
          };
        }
        this.edited = this.isDirty();
        return;
      }

      const fallbackType =
        this.connectedDeviceInfo?.deviceType ?? this.activeDeviceType;
      const normalized = normalizeConfig(parsed, fallbackType);
      if (normalized) {
        this.deviceConfig = normalized;
        this.message = "config loaded";
      } else {
        console.log("invalid items");
        this.deviceConfig = null;
        this.message = "invalid config format from device";
      }
    } catch (e) {
      console.log("failed to parse");
      console.log(e);
      this.deviceConfig = null;
      this.message = "failed to parse device config";
    }
    this.edited = this.isDirty();
  }

  async send(text: string) {
    if (this.writer === null) return null;
    console.log("< " + text);
    const lines = text.replace(/\r?\n$/, "").split(/\r?\n/);
    for (const line of lines) {
      if (line.length > 0) {
        this.appendLog("tx", line);
      }
    }
    await this.writer.write(text);
  }

  async sendCommand(rawCommand: string): Promise<boolean> {
    if (this.writer === null) return false;
    const sanitized = rawCommand.replace(/[\r\n]+/g, " ").trim();
    if (!sanitized) return false;
    await this.send(`${sanitized}\n`);
    return true;
  }

  async runSlot(slotIndex: number): Promise<boolean> {
    if (!Number.isInteger(slotIndex) || slotIndex < 0) return false;
    if (this.writer === null) return false;
    this.message = `running slot ${slotIndex + 1}`;
    return await this.sendCommand(`run ${slotIndex + 1}`);
  }

  async execTempCommand(command: SlotCommand): Promise<boolean> {
    if (this.writer === null) return false;
    const payload = JSON.stringify(command);
    this.message = "executing temp command";
    return await this.sendCommand(`exec_json ${payload}`);
  }

  async saveAndRunSlot(slotIndex: number): Promise<boolean> {
    if (this.currentPort === null || this.writer === null) return false;
    if (!Number.isInteger(slotIndex) || slotIndex < 0) return false;
    await this.saveConfigFromEditing();
    await delay(100);
    return await this.runSlot(slotIndex);
  }

  async cancelExecution(): Promise<boolean> {
    if (this.writer === null) return false;
    this.message = "canceling execution";
    return await this.sendCommand("cancel");
  }

  async requestDeviceInfo() {
    if (this.currentPort === null) return null;
    await this.send("device_info\n");
    await delay(50);
  }

  async requestList() {
    if (this.currentPort === null) return null;
    this.message = "reading list";
    await this.send("list_json\n");
  }

  loadConfigToEditing() {
    if (this.deviceConfig) {
      const snapshot = $state.snapshot(this.deviceConfig);
      const fallbackType =
        this.connectedDeviceInfo?.deviceType ?? this.activeDeviceType;
      const normalized = normalizeConfig(snapshot, fallbackType);
      if (normalized) {
        this.activeDeviceType = normalized.deviceType;
        this.editingConfigs[normalized.deviceType] = normalized;
        this.edited = false;
      }
    }
  }

  async saveConfigFromEditing() {
    if (this.currentPort) {
      this.message = "writing config";
      const jsonPayload = JSON.stringify(this.editingConfig);
      await this.send(`set_json ${jsonPayload}\n`);
      await delay(100);
      await this.send("list_json\n");
      // list_jsonの結果でthis.deviceConfigが更新される
    }
  }

  setDeviceType(deviceType: DeviceType) {
    this.activeDeviceType = deviceType;
    this.edited = this.isDirty();
  }

  resetEditingToDefault() {
    this.editingConfigs[this.activeDeviceType] = createDefaultConfig(this.activeDeviceType);
    this.edited = this.isDirty();
  }

  assignSlot(slotIndex: number, command: SlotCommand) {
    const targetConfig = this.editingConfigs[this.activeDeviceType];
    while (targetConfig.slots.length <= slotIndex) {
      targetConfig.slots.push("");
    }
    targetConfig.slots[slotIndex] = JSON.parse(JSON.stringify(command)) as SlotCommand;
    this.edited = this.isDirty();
  }

  syncUpdatedMacro(updated: MacroCommand, originalName: string) {
    for (const devType of Object.keys(this.editingConfigs) as DeviceType[]) {
      this.editingConfigs[devType].slots = this.editingConfigs[devType].slots.map((slot) => {
        if (isMacroCommand(slot) && slot.name === originalName) {
          return cloneMacroCommand(updated);
        }
        return slot;
      });
    }
    this.edited = this.isDirty();
  }

  replaceEditingConfig(config: DeviceConfig) {
    this.activeDeviceType = config.deviceType;
    this.editingConfigs[config.deviceType] = JSON.parse(JSON.stringify(config)) as DeviceConfig;
    this.edited = this.isDirty();
  }

  refreshDirty() {
    this.edited = this.isDirty();
  }

  updateEditing(value: string): string | null {
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch (e) {
      return e instanceof Error ? `JSONの構文エラー: ${e.message}` : "JSONの構文が正しくありません。";
    }

    const normalized = normalizeConfig(parsed, this.activeDeviceType);
    if (!normalized) {
      return "設定JSONの形式が不正です（version: 2, deviceType, slots が必要です）。";
    }

    this.activeDeviceType = normalized.deviceType;
    this.editingConfigs[normalized.deviceType] = normalized;
    this.edited = this.isDirty();
    return null;
  }

  isDirty() {
    if (this.deviceConfig && this.deviceConfig.deviceType === this.activeDeviceType) {
      const currentJson = JSON.stringify(this.deviceConfig);
      const editingJson = JSON.stringify(this.editingConfig);
      return currentJson != editingJson;
    }
    return false;
  }
}

const delay = (msec: number) => {
  return new Promise((resolve) => setTimeout(resolve, msec));
};
