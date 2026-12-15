import { type Port, type Frame } from "./link";
import { packet, raw, rateCode, table, u16 } from "./protocol";
import { defaults } from "../settings";
export type Fault =
  | "busy"
  | "unsupported"
  | "timeout"
  | "disconnect"
  | "bad crc"
  | "mismatch"
  | "wrong command";
export class VirtualMouse implements Port {
  calls: Frame[] = [];
  faults: Fault[] = [];
  private registers = new Map<string, number[]>([
    ["4/5", [1, ...u16(1600), ...u16(1600), 0, 0]],
    ["4/6", table(defaults, [0, 1, 2, 3, 4])],
    ["0/64", [0, rateCode(1000)]],
    ["0/1", [1, 2]],
    ["7/0", [0, 219]],
    ["7/4", [0, 0]],
    ["7/3", u16(300)],
    ["7/1", [raw(15)]],
    ["2/20", [1, 0]],
    ["2/23", [1, 1]],
    ...[1, 4, 10].map((z): [string, number[]] => [
      "15/4/" + z,
      [1, z, raw(80)],
    ]),
  ]);
  async close() {}
  async exchange(p: Frame) {
    this.calls.push(p);
    const fault = this.faults.shift();
    if (fault === "timeout") return new Promise<Frame>(() => {});
    if (fault === "disconnect") throw Error("Disconnected");
    const [c, id] = p.slice(6, 8),
      cmd = id & 127;
    const key = c + "/" + cmd + (c === 15 && cmd === 4 ? "/" + p[9] : "");
    const write = !(id & 128);
    const status =
      fault === "busy"
        ? 1
        : fault === "unsupported" || (!write && !this.registers.has(key))
          ? 5
          : 2;
    if (write && status === 2 && fault !== "mismatch")
      this.registers.set(key, Array.from(p.slice(8, 8 + p[5])));
    const a = write ? [] : this.registers.get(key) || [];
    const r = packet(
      c,
      fault === "wrong command" ? id ^ 1 : id,
      a,
      a.length,
      p[1],
    );
    r[0] = status;
    if (fault === "bad crc") r[88] ^= 1;
    return r;
  }
}
