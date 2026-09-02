/**
 * 系统指标纯函数单测：时长/字节格式化、占比夹取、CPU 双采样差值。
 * 期望值均手工推算；采集副作用（os/fs/prisma）不在单测范围（见 jest.config 注释）。
 */
import {
  formatDuration,
  formatBytes,
  percentUsed,
  cpuPercent,
  type CpuSample,
} from "./system-metrics";

describe("formatDuration", () => {
  it("0 秒 → 「0秒」", () => {
    expect(formatDuration(0)).toBe("0秒");
  });

  it("不足 1 分钟 → 「45秒」", () => {
    expect(formatDuration(45)).toBe("45秒");
  });

  it("90 秒 → 「1分30秒」", () => {
    expect(formatDuration(90)).toBe("1分30秒");
  });

  it("2 小时 6 分 → 「2小时6分」（对应舱态图 1 样式）", () => {
    expect(formatDuration(2 * 3600 + 6 * 60)).toBe("2小时6分");
  });

  it("跨天 → 「3天2小时」（不足 1 小时的尾数舍去）", () => {
    expect(formatDuration(3 * 86400 + 2 * 3600 + 59 * 60)).toBe("3天2小时");
  });
});

describe("formatBytes", () => {
  it("0 → 「0 B」", () => {
    expect(formatBytes(0)).toBe("0 B");
  });

  it("字节级不换算 → 「512 B」", () => {
    expect(formatBytes(512)).toBe("512 B");
  });

  it("1024 → 「1 KB」（整值去掉 .0）", () => {
    expect(formatBytes(1024)).toBe("1 KB");
  });

  it("1536 → 「1.5 KB」", () => {
    expect(formatBytes(1536)).toBe("1.5 KB");
  });

  it("1.9 GiB → 「1.9 GB」", () => {
    expect(formatBytes(Math.round(1.9 * 1024 ** 3))).toBe("1.9 GB");
  });

  it("1 TiB → 「1 TB」", () => {
    expect(formatBytes(1024 ** 4)).toBe("1 TB");
  });
});

describe("percentUsed", () => {
  it("普通占比四舍五入到 1 位小数：1.9/7.4 → 25.7", () => {
    expect(percentUsed(1.9, 7.4)).toBe(25.7);
  });

  it("总量为 0 → 0（不产生 NaN）", () => {
    expect(percentUsed(10, 0)).toBe(0);
  });

  it("超过总量 → 夹到 100", () => {
    expect(percentUsed(9, 7.4)).toBe(100);
  });

  it("负值 → 夹到 0", () => {
    expect(percentUsed(-1, 7.4)).toBe(0);
  });
});

describe("cpuPercent", () => {
  const sample = (idle: number, total: number): CpuSample => ({ idle, total });

  it("按空闲/总增量求占用：40/60 空闲 → 33.3%", () => {
    expect(cpuPercent(sample(100, 200), sample(140, 260))).toBe(33.3);
  });

  it("两次采样相同 → 0%", () => {
    expect(cpuPercent(sample(100, 200), sample(100, 200))).toBe(0);
  });

  it("总增量为 0 → 0（不产生 NaN）", () => {
    expect(cpuPercent(sample(0, 0), sample(0, 0))).toBe(0);
  });

  it("空闲倒退（计数器重置）→ 夹到 0", () => {
    expect(cpuPercent(sample(140, 260), sample(100, 200))).toBe(0);
  });
});
