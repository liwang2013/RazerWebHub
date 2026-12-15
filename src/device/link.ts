import { ids, packet, parse, Rejected, vendorId } from "./protocol";
export type Frame = Uint8Array<ArrayBuffer>;
export type Port = {
  exchange: (p: Frame) => Promise<Uint8Array>;
  close: () => Promise<void>;
};
export const pause = (ms: number) =>
  new Promise<void>((r) => setTimeout(r, ms));
export function candidates(devices: HIDDevice[]) {
  function supported(c: HIDCollectionInfo): boolean {
    return (
      !!c.featureReports?.some(
        (f) =>
          f.reportId === 0 &&
          [720, 728].includes(
            (f.items || []).reduce(
              (n, x) => n + (x.reportSize || 0) * (x.reportCount || 0),
              0,
            ),
          ),
      ) || !!c.children?.some(supported)
    );
  }
  return devices.filter(
    (d) =>
      d.vendorId === vendorId &&
      ids.includes(d.productId) &&
      d.collections.some(supported),
  );
}
export function usb(d: HIDDevice): Port {
  return {
    async exchange(p) {
      await d.sendFeatureReport(0, p);
      await pause(48);
      const v = await d.receiveFeatureReport(0);
      return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
    },
    async close() {
      if (d.opened) await d.close();
    },
  };
}
export const hex = (n: number) => n.toString(16).padStart(2, "0");
export class Link {
  private queue = Promise.resolve();
  closed = false;
  log: string[] = [];
  constructor(
    private port: Port,
    public tx = 31,
    private timeout = 1600,
  ) {}
  close() {
    if (!this.closed) {
      this.closed = true;
      void this.port.close().catch(() => {});
    }
  }
  send(cls: number, cmd: number, args: number[] = [], size = args.length) {
    const p = packet(cls, cmd, args, size, this.tx);
    const job = this.queue.then(async () => {
      for (let i = 0; i < 4; i++) {
        if (this.closed) throw Error("Disconnected");
        let timer: ReturnType<typeof setTimeout> | undefined;
        const start = performance.now();
        this.log = [
          ...this.log.slice(-58),
          "TX " + Array.from(p.slice(0, 8 + size), hex).join(" "),
        ];
        try {
          const b = await Promise.race([
            this.port.exchange(p),
            new Promise<never>((_, reject) => {
              timer = setTimeout(
                () => reject(Error("HID timeout")),
                this.timeout,
              );
            }),
          ]);
          if (this.closed) throw Error("Disconnected");
          this.log.push(
            "RX " +
              Array.from(b.slice(0, 16), hex).join(" ") +
              " · " +
              Math.round(performance.now() - start) +
              " ms",
          );
          const result = parse(p, b);
          if (result) return result;
          await pause(30 * (i + 1));
        } catch (error) {
          this.log.push(String(error));
          if (!(error instanceof Rejected)) this.close();
          throw error;
        } finally {
          clearTimeout(timer);
        }
      }
      throw new Rejected("Busy after 4 attempts");
    });
    this.queue = job.then(
      () => {},
      () => {},
    );
    return job;
  }
}
export async function discover(
  devices: HIDDevice[],
  probe: (link: Link) => Promise<void>,
  tx = 31,
) {
  let reason =
    "No compatible control interface. Use USB or the 2.4 GHz receiver.";
  for (const d of candidates(devices)) {
    const link = new Link(usb(d), tx);
    try {
      if (!d.opened) await d.open();
      await probe(link);
      if (link.closed) throw Error("Disconnected while probing");
      return { d, link };
    } catch (e) {
      link.close();
      reason = String(e);
    }
  }
  throw Error(reason + " Wake the mouse, close other control apps and retry.");
}
